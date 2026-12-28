'use client';

import { FaceSmile } from '@gravity-ui/icons';
import { Button, Popover } from '@heroui/react';
import { useState, type ComponentProps, type RefObject } from 'react';
import { useLocalStorage } from '@/hooks/useLocalStorage';

const RECENT_EMOJIS_STORAGE_KEY = 'emoji-picker:recent';
const MAX_RECENT_EMOJIS = 8;

function normalizeRecentEmojis(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(raw.filter((item): item is string => typeof item === 'string' && item.length > 0)),
  ).slice(0, MAX_RECENT_EMOJIS);
}

function pushRecentEmoji(recent: readonly string[], emoji: string): string[] {
  return [emoji, ...recent.filter((item) => item !== emoji)].slice(0, MAX_RECENT_EMOJIS);
}

interface EmojiCategory {
  id: string;
  label: string;
  emojis: string[];
}

const EMOJI_CATEGORIES: readonly EmojiCategory[] = [
  {
    id: 'smileys',
    label: 'Смайлики',
    emojis: [
      '😀', '😄', '😁', '😆', '😅', '🤣', '😂', '🙂', '🙃', '😉', '😊', '😇', '🥰', '😍', '🤩', '😘', '😗', '☺️',
      '😚', '😙', '😋', '😛', '😜', '🤪', '😝', '🤑', '🤗',
      '🤭', '🤫', '🤔', '🤐', '🤨', '😐', '😑',
      '😶', '😏', '😒', '🙄', '😬', '🤥', '😌',
      '😔', '😪', '🤤', '😴', '😷', '🤒', '🤕', '🤢', '🤮', '🤧',
      '🥵', '🥶', '🥴', '😵', '🤯', '🤠', '🥳', '😎',
      '🤓', '🧐', '😕', '😟', '🙁', '😮', '😯', '😲', '😳', '🥺', '😦', '😧', '😨', '😰', '😥', '😢', '😭', '😱', '😖',
      '😣', '😞', '😓', '😩', '😫', '🥱', '😤', '😡', '😠', '🤬',
      '😈', '👿', '💀', '💩', '🤡', '👹', '👺', '👻', '👽', '👾',
      '🤖', '🎃', '😺', '😸', '😹', '😻', '😼', '😽', '🙀', '😿', '😾',
    ],
  },
  {
    id: 'gestures',
    label: 'Жесты',
    emojis: [
      '👋', '🤚', '🖐️', '✋', '🖖', '👌', '🤏', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉',
      '👆', '👇', '☝️', '👍', '👎', '✊', '👊', '🤛', '🤜',
      '👏', '🙌', '👐', '🤲', '🤝', '🙏', '💅', '🤳', '💪',
      '🦾', '🦵', '🦶', '👂', '👃', '🧠', '🦷', '🦴',
      '👀', '👁️', '👅', '👄', '👤', '👥', '🕵️', '💂', '👷', '🤴',
      '👸', '🦸', '🦹', '🧙', '🧚', '🧛', '🧜', '🧝', '🧞', '🧟',
    ],
  },
  {
    id: 'hearts',
    label: 'Сердца и символы',
    emojis: [
      '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔',
      '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟', '💯',
      '💢', '💥', '💫', '💦', '💨', '💬', '💭', '💤', '⭐', '🌟',
      '✨', '⚡', '🔥', '🌈', '☀️', '🌤️', '⛅', '🌥️', '☁️', '🌦️',
      '🌧️', '⛈️', '🌩️', '🌨️', '❄️', '☃️', '⛄', '💧', '🌊', '🎉',
      '🎊', '🎈', '🎁', '🎂', '🎀', '🎗️', '🏆', '🥇', '🥈', '🥉',
      '✅', '❌', '❗', '❓', '⚠️', '♻️', '🔔', '🔕', '🔒', '🔓',
      '🔑', '💡', '📌', '📍', '📎', '🔗', '🧷', '📝', '📅', '⏰',
      '⏳', '⌛', '🕐', '🚀', '🎯', '🏁', '🚩', '🏳️', '🏴', '🆗',
    ],
  },
  {
    id: 'nature',
    label: 'Животные и природа',
    emojis: [
      '🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯',
      '🦁', '🐮', '🐷', '🐸', '🐵', '🐔', '🐧', '🐦', '🐤', '🦆',
      '🦅', '🦉', '🦇', '🐺', '🐗', '🐴', '🦄', '🐝', '🦋',
      '🐌', '🐞', '🐢', '🐍', '🦎', '🐙', '🦑', '🦐', '🦀', '🐡',
      '🐠', '🐟', '🐬', '🐳', '🦈', '🐊', '🐅', '🐆', '🦓', '🦍',
      '🐘', '🦛', '🦏', '🐪', '🐫', '🦒', '🦘', '🐄', '🐎', '🐖',
      '🐑', '🦙', '🐐', '🦌', '🐕', '🐈', '🐓', '🦃', '🦚', '🦜',
      '🦢', '🕊️', '🐇', '🦝', '🦔', '🌵', '🎄', '🌲', '🌳', '🌴',
      '🌱', '🌿', '☘️', '🍀', '🍃', '🍂', '🍁', '🍄', '🌾', '💐',
      '🌷', '🌹', '🥀', '🌺', '🌸', '🌼', '🌻', '🌞', '🌝', '🌚',
      '🌍', '🌎', '🌏', '🌕', '🌙', '🪐', '🌋', '⛰️', '🏔️', '🏕️',
    ],
  },
  {
    id: 'food',
    label: 'Еда и напитки',
    emojis: [
      '🍏', '🍎', '🍐', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓',
      '🍈', '🍒', '🍑', '🥭', '🍍', '🥥', '🥝', '🍅', '🍆', '🥑',
      '🥦', '🥬', '🥒', '🌶️', '🌽', '🥕', '🧄', '🧅',
      '🥔', '🍠', '🥐', '🥯', '🍞', '🥖', '🥨', '🧇', '🥞', '🧈',
      '🍳', '🧀', '🥗', '🥙', '🌮', '🌯', '🥘', '🍲', '🥣',
      '🍿', '🧂', '🍔', '🍟', '🍕', '🌭', '🥪', '🍱', '🍣', '🍤',
      '🍜', '🍝', '🍫', '🍬', '🍭', '🍮', '🍯', '🍰', '🎂', '🧁',
      '🍦', '🍧', '🍨', '🍩', '🍪', '☕', '🍵', '🧃', '🥤',
      '🍺', '🍻', '🥂', '🍷', '🍸', '🍹', '🥃', '🍾', '🧉',
    ],
  },
  {
    id: 'misc',
    label: 'Разное',
    emojis: [
      '⚽', '🏀', '🏈', '⚾', '🎾', '🏐', '🏉', '🎱', '🏓', '🏸',
      '🏒', '🏑', '🥍', '🏏', '🥊', '🥋', '🎯', '🎮', '🕹️', '🎰',
      '🧩', '🎨', '🎭', '🎬', '🎤', '🎧', '🎼', '🎹', '🥁', '🎷',
      '🎺', '🎸', '🪕', '🎻', '🎲', '♟️', '🚗', '🚕', '🚙', '🚌',
      '🏎️', '🚓', '🚑', '🚒', '🚐', '🚚', '🚜', '🚲', '🛵', '🏍️',
      '🚨', '🚀', '🛸', '🚁', '⛵', '🚤', '🚢', '⚓', '🚧', '🚦',
      '🗺️', '🗿', '🗽', '🗼', '🏰', '🏯', '🏟️', '🎡', '🎢', '🎠',
      '⛲', '🏖️', '🏝️', '🏜️', '⛰️', '🏔️', '⛺', '🏠', '🏡', '🏢',
      '🏬', '🏥', '🏦', '🏨', '🏪', '🏫', '💒', '🏛️', '⛪', '🕌',
      '🎆', '🎇', '🌅', '🌄', '🌠', '🌇', '🌆', '🏙️', '🌃', '🌌',
    ],
  },
];

const GRID_BUTTON_CLASS =
  'inline-flex size-8 items-center justify-center rounded-md text-lg leading-none transition-colors hover:bg-surface-secondary focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none';

interface EmojiPickerProps {
  /** Textarea that receives the emoji. */
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  /** Called with the new textarea value after insertion. */
  onChange: (value: string) => void;
  isDisabled?: boolean;
  placement?: ComponentProps<typeof Popover.Content>['placement'];
  size?: ComponentProps<typeof Button>['size'];
}

export function EmojiPicker({
  textareaRef,
  onChange,
  isDisabled = false,
  placement = 'bottom end',
  size,
}: EmojiPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [getRecentFromStorage, setRecentInStorage] = useLocalStorage<string[]>(RECENT_EMOJIS_STORAGE_KEY);
  const [recentEmojis, setRecentEmojis] = useState<string[]>([]);

  const handleOpenChange = (open: boolean) => {
    if (open && isDisabled) return;
    if (open) {
      setRecentEmojis(normalizeRecentEmojis(getRecentFromStorage()));
    }
    setIsOpen(open);
  };

  const insertEmoji = (emoji: string) => {
    const nextRecent = pushRecentEmoji(normalizeRecentEmojis(getRecentFromStorage()), emoji);
    setRecentInStorage(nextRecent);
    setRecentEmojis(nextRecent);

    const textarea = textareaRef.current;
    if (!textarea) {
      onChange(`${emoji}`);
      setIsOpen(false);
      return;
    }

    const hasFocus = document.activeElement === textarea;
    const start = hasFocus ? (textarea.selectionStart ?? textarea.value.length) : textarea.value.length;
    const end = hasFocus ? (textarea.selectionEnd ?? start) : start;
    const nextValue = textarea.value.slice(0, start) + emoji + textarea.value.slice(end);
    const caret = start + emoji.length;

    onChange(nextValue);
    setIsOpen(false);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const el = textareaRef.current;
        if (!el) return;
        el.focus();
        el.setSelectionRange(caret, caret);
        el.scrollTop = el.scrollHeight;
      });
    });
  };

  const categories: readonly EmojiCategory[] =
    recentEmojis.length > 0
      ? [{ id: 'recent', label: 'Недавние', emojis: recentEmojis }, ...EMOJI_CATEGORIES]
      : EMOJI_CATEGORIES;

  return (
    <Popover isOpen={isDisabled ? false : isOpen} onOpenChange={handleOpenChange}>
      <Popover.Trigger>
        <Button
          isIconOnly
          aria-label="Добавить смайлик"
          isDisabled={isDisabled}
          size={size}
          variant="outline"
          onMouseDown={(event) => event.preventDefault()}
        >
          <FaceSmile className={size === 'sm' ? 'size-3.5' : 'size-4'} />
        </Button>
      </Popover.Trigger>
      <Popover.Content className="w-[312px] rounded-xl p-2" data-emoji-picker placement={placement}>
        <Popover.Dialog className="flex max-h-[320px] flex-col gap-2 overflow-y-auto pr-1" data-emoji-picker>
          {categories.map((category) => (
            <section key={category.id} aria-label={category.label} className="flex flex-col gap-1">
              <div className="text-muted px-1 text-xs font-medium">{category.label}</div>
              <div className="grid grid-cols-8 gap-0.5">
                {category.emojis.map((emoji, index) => (
                  <button
                    key={`${category.id}-${index}`}
                    aria-label={`Вставить смайлик ${emoji}`}
                    className={GRID_BUTTON_CLASS}
                    title={emoji}
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => insertEmoji(emoji)}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
