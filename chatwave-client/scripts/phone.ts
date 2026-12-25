import { createSocket } from "node:dgram";
import { createServer as createHttpServer } from "node:http";
import { createServer as createHttpsServer } from "node:https";
import { createServer, type Socket } from "node:net";
import { networkInterfaces } from "node:os";
import { join } from "node:path";
import { styleText } from "node:util";
import type { Plugin } from "vite";

/** How every https connection starts. */
const TLS_HANDSHAKE = 22;

/** This computer's address on the network it goes online with, if it's on one. */
function mainAddress(): Promise<string | null> {
  return new Promise((resolve) => {
    const socket = createSocket("udp4");
    const done = (address: string | null) => {
      socket.close();
      resolve(address);
    };
    socket.once("error", () => done(null));
    // Sends nothing: it only makes the system choose a network.
    socket.connect(53, "1.1.1.1", () => done(socket.address().address));
  });
}

/** How the hardware address of a virtual machine's network, or of a VPN, starts: VMware, VirtualBox, Hyper-V and WSL, Docker, OpenVPN, and none at all. */
const VIRTUAL = /^(00:50:56|00:0c:29|0a:00:27|08:00:27|00:15:5d|02:42|00:ff|00:00:00:00:00:00)/i;

/** Its addresses on networks a phone can be on too, the likeliest first. */
function phoneAddresses(main: string | null): string[] {
  const all = Object.values(networkInterfaces())
    .flatMap((addresses) => addresses ?? [])
    .filter(({ family, internal, address }) => family === "IPv4" && !internal && !address.startsWith("169.254."));
  const real = all.filter(({ mac, netmask }) => !VIRTUAL.test(mac) && netmask !== "255.255.255.255");
  return (real.length > 0 ? real : all).map(({ address }) => address).sort((a, b) => Number(b === main) - Number(a === main));
}

/**
 * Opens the app to phones on the same Wi-Fi (`composer phone`). Browsers only give the
 * microphone and the camera to https addresses, so this computer's network address answers
 * with https, using a certificate made here, while http://localhost works as always.
 */
export function phoneAddress(): Plugin {
  return {
    name: "chatwave:phone",
    apply: "serve",

    // The API and Reverb only listen on this computer, so the phone reaches them through
    // the page's own address (useRealtime.ts does the same for the socket).
    config: () => ({
      define: { "import.meta.env.VITE_API_URL": JSON.stringify("/api") },
      server: {
        proxy: {
          "^/api/": { target: "http://127.0.0.1:8000", xfwd: true },
          "^/app/": { target: "ws://127.0.0.1:8080", ws: true, headers: { origin: "http://localhost:5173" } },
        },
      },
    }),

    async configureServer(server) {
      const { httpServer, config } = server;
      if (!httpServer) return;
      const { port } = config.server;
      const main = await mainAddress();
      const addresses = phoneAddresses(main);
      // Loaded only here, so `composer dev` doesn't need it.
      const { getCertificate } = await import("@vitejs/plugin-basic-ssl");
      const certificate = await getCertificate(join(config.cacheDir, "phone"));

      const https = createHttpsServer({ key: certificate, cert: certificate }, server.middlewares);
      https.on("upgrade", (...request) => httpServer.emit("upgrade", ...request));
      // An address typed without "https://" is tried with http first.
      const http = createHttpServer((request, response) => {
        response.writeHead(307, { Location: `https://${request.headers.host}${request.url}` }).end();
      });

      const sockets = new Set<Socket>();
      const doors = addresses.map((address) => {
        const door = createServer((socket) => {
          sockets.add(socket);
          socket.on("close", () => sockets.delete(socket)).on("error", () => socket.destroy());
          socket.once("data", (start) => {
            socket.pause();
            socket.unshift(start);
            (start[0] === TLS_HANDSHAKE ? https : http).emit("connection", socket);
            process.nextTick(() => socket.resume());
          });
        });
        door.on("error", (error) => config.logger.error(`Phones can't open https://${address}:${port}/: ${error.message}`));
        return { door, address };
      });

      httpServer.once("listening", () => doors.forEach(({ door, address }) => door.listen(port, address)));
      httpServer.once("close", () => {
        doors.forEach(({ door }) => door.close());
        sockets.forEach((socket) => socket.destroy());
      });

      server.printUrls = () => {
        const [phone, ...others] = addresses.map((address) => `https://${address}:${port}/`);
        const lines = [`  ➜  Computer: ${styleText("cyan", `http://localhost:${port}/`)}`];
        if (phone) {
          lines.push(
            `  ➜  Phone:    ${styleText("cyan", phone)}  (on the same Wi-Fi)`,
            "     The first time, the phone warns that the connection isn't private: choose Advanced,",
            "     then Proceed (on an iPhone: Show Details, then visit this website).",
          );
          if (others.length > 0) lines.push(`     If it doesn't open, try ${others.join(" or ")}`);
          if (main && !addresses.includes(main)) lines.push("     A VPN seems to be on. If the phone can't open the address, turn the VPN off.");
        } else {
          lines.push("  ➜  Phone:    this computer isn't on a network. Connect it to your Wi-Fi, then start again.");
        }
        lines.forEach((line) => config.logger.info(line));
      };
    },
  };
}
