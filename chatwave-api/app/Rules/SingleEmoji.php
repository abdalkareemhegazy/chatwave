<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Exactly one emoji: a pictograph (optionally with a skin tone, or joined to others, as in
 * family and profession emoji), a flag, or a keycap. Nothing else gets stored as a reaction.
 */
class SingleEmoji implements ValidationRule
{
    // Spelled out as ranges so it doesn't depend on the PCRE version's Unicode tables.
    // Flag letters (1F1E6-1F1FF) and skin tones (1F3FB-1F3FF) are left out: on their own
    // they aren't emoji.
    private const PICTOGRAPH = '[\x{A9}\x{AE}\x{203C}\x{2049}\x{2122}\x{2139}\x{2190}-\x{21FF}\x{2300}-\x{23FF}\x{2460}-\x{24FF}\x{25A0}-\x{27BF}\x{2900}-\x{297F}\x{2B00}-\x{2BFF}\x{3030}\x{303D}\x{3297}\x{3299}\x{1F000}-\x{1F1E5}\x{1F200}-\x{1F3FA}\x{1F400}-\x{1FAFF}]';

    private const MODIFIER = '(?:\x{FE0F}|[\x{1F3FB}-\x{1F3FF}])?';

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || ! self::matches($value)) {
            $fail(__('Choose a single emoji.'));
        }
    }

    public static function matches(string $value): bool
    {
        $one = self::PICTOGRAPH.self::MODIFIER;

        $pattern = '/^(?:'
            .'[\x{1F1E6}-\x{1F1FF}]{2}'                       // a flag: two regional indicators
            .'|[#*0-9]\x{FE0F}?\x{20E3}'                      // a keycap
            .'|'.$one.'(?:\x{200D}'.$one.')*'                 // one pictograph, or several joined
            .'(?:[\x{E0020}-\x{E007E}]+\x{E007F})?'           // regional flags (tag sequences)
            .')$/u';

        return mb_strlen($value) <= 10 && preg_match($pattern, $value) === 1;
    }
}
