<?php

namespace App\Support;

/**
 * Makes text easy to find: "أحمد", "احمد" and "أَحْمَد" are the same word to someone
 * searching, and so are "Hello" and "hello".
 */
final class SearchText
{
    /** Letters people type interchangeably. */
    private const LETTERS = [
        'أ' => 'ا', 'إ' => 'ا', 'آ' => 'ا', 'ٱ' => 'ا',
        'ى' => 'ي', 'ئ' => 'ي', 'ؤ' => 'و', 'ة' => 'ه',
        '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4',
        '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9',
    ];

    public static function normalize(?string $text): string
    {
        // Vowel marks, the superscript alef and the stretching character carry no meaning here.
        $plain = preg_replace('/[\x{0610}-\x{061A}\x{064B}-\x{065F}\x{0670}\x{0640}]/u', '', (string) $text) ?? '';
        $plain = strtr(mb_strtolower($plain), self::LETTERS);

        return trim(preg_replace('/\s+/u', ' ', $plain) ?? $plain);
    }

    /**
     * A LIKE pattern matching the text anywhere, to use with ESCAPE '!' ("!" works on
     * SQLite, MySQL and PostgreSQL).
     */
    public static function pattern(string $term): string
    {
        return '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], self::normalize($term)).'%';
    }
}
