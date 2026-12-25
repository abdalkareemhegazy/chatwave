<?php

namespace App\Enums;

/**
 * Everything a role can allow. Roles store these values; the Admin role always has all.
 */
enum Permission: string
{
    // Chat features
    /** See whether your messages were delivered and seen. */
    case MessageStatus = 'messages.status';

    /** Turn off read receipts, so others can't see when you've read their messages. */
    case HideReadReceipts = 'receipts.hide';

    /** Hide your online status and last seen. */
    case HideOnlineStatus = 'presence.hide';

    /** See "typing…" and "recording…" while other people write. */
    case SeeTyping = 'presence.typing';

    /** Search the text of messages, and what was said in voice messages. */
    case SearchMessages = 'messages.search';

    case ForwardMessages = 'messages.forward';

    case StarMessages = 'messages.star';

    /** Pin messages to the top of a chat, for everyone in it. */
    case PinMessages = 'messages.pin';

    /** Pin, mute, archive and clear your own chats, and delete messages just for yourself. */
    case OrganizeChats = 'chats.organize';

    /** Name people with @ in groups, so they're told. */
    case MentionPeople = 'messages.mention';

    /** Notifications on their computer or phone. (Shown by the app; the API has no part in it.) */
    case Notifications = 'notifications.desktop';

    /** Make new messages in a chat delete themselves after a while. */
    case DisappearingMessages = 'chats.disappear';

    /** Write a message now and have it sent later. */
    case ScheduleMessages = 'messages.schedule';

    case CreatePolls = 'polls.create';

    case CreateGroups = 'groups.create';

    /** Make links that let people join a group. */
    case InviteToGroups = 'groups.invite';

    case VoiceCalls = 'calls.voice';

    case VideoCalls = 'calls.video';

    /** Show their screen during a call. (Happens in the app: the API never sees calls.) */
    case ShareScreen = 'calls.screen';

    /** Record and send voice messages. */
    case SendVoice = 'voice.send';

    /** Send photos and videos. */
    case SendMedia = 'media.send';

    /** Send documents and other files. */
    case SendFiles = 'files.send';

    /** Turn voice into text: under voice messages, and dictating into the message box. */
    case TranscribeVoice = 'voice.transcribe';

    // Administration
    case ViewOverview = 'admin.overview';

    case ViewPeople = 'admin.people';

    /** Suspend and restore accounts, and sign people out everywhere. */
    case ModeratePeople = 'admin.moderate';

    /** Create and change roles, and choose people's roles. */
    case ManageRoles = 'admin.roles';

    case ViewActivity = 'admin.activity';

    case ViewSystem = 'admin.system';

    public function isAdministrative(): bool
    {
        return str_starts_with($this->value, 'admin.');
    }

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_map(fn (self $permission) => $permission->value, self::cases());
    }
}
