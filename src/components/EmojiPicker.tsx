'use client';

import { FaceSmile } from '@gravity-ui/icons';
import { Button, Popover } from '@heroui/react';
import { useState, type ComponentProps, type RefObject } from 'react';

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
}

export function EmojiPicker({
  textareaRef,
  onChange,
  isDisabled = false,
  placement = 'bottom end',
}: EmojiPickerProps) {
  const [isOpen, setIsOpen] = useState(false);

  const insertEmoji = (emoji: string) => {
    const textarea = textareaRef.current;
    if (!textarea) {
      onChange(`${emoji}`);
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

  return (
    <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
      <Popover.Trigger>
        <Button
          isIconOnly
          aria-label="Добавить смайлик"
          isDisabled={isDisabled}
          variant="outline"
          onMouseDown={(event) => event.preventDefault()}
        >
          <FaceSmile className="size-4" />
        </Button>
      </Popover.Trigger>
      <Popover.Content className="w-[312px] rounded-xl p-2" placement={placement}>
        <Popover.Dialog className="flex max-h-[320px] flex-col gap-2 overflow-y-auto pr-1" data-emoji-picker>
          {EMOJI_CATEGORIES.map((category) => (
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
