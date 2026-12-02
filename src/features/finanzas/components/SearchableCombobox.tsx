import { Check, Plus, Search, X } from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { normalizeSearchText } from '../domain/calculations';
import type { ComboboxBadgeVariant, ComboboxOption } from './comboboxOptions';

interface SearchableComboboxProps<T = unknown> {
  id?: string;
  ariaLabel?: string;
  options: ComboboxOption<T>[];
  value: string;
  onChange: (nextId: string) => void;
  placeholder?: string;
  allowEmpty?: boolean;
  emptyOptionLabel?: string;
  onCreateNew?: (typedText: string) => void | Promise<void>;
  formatCreateNewLabel?: (typedText: string) => string;
  noResultsText?: string;
  disabled?: boolean;
  required?: boolean;
}

const BADGE_CLASSES: Record<ComboboxBadgeVariant, string> = {
  sand: 'bg-accent-sand/15 border-accent-sand/40 text-accent-sand',
  danger: 'bg-status-agotado-bg border-status-agotado/40 text-status-agotado-text',
  success:
    'bg-status-inmediata-bg border-status-inmediata/35 text-status-inmediata-text',
  neutral: 'bg-bg-primary border-border-subtle text-text-secondary',
};

export function SearchableCombobox<T = unknown>({
  id,
  ariaLabel,
  options,
  value,
  onChange,
  placeholder = 'Buscar...',
  allowEmpty = false,
  emptyOptionLabel,
  onCreateNew,
  formatCreateNewLabel,
  noResultsText = 'Sin coincidencias',
  disabled = false,
  required = false,
}: SearchableComboboxProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.id === value) ?? null,
    [options, value]
  );

  const [isOpen, setIsOpen] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);
  const [isFiltering, setIsFiltering] = useState(false);
  const [inputText, setInputText] = useState('');
  const [creating, setCreating] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const displayValue =
    isOpen && isFiltering ? inputText : (selectedOption?.label ?? '');

  useEffect(() => {
    if (!isOpen) return;
    const frameId = window.requestAnimationFrame(() => {
      setAnimateIn(true);
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setAnimateIn(false);
        setIsFiltering(false);
        if (allowEmpty && isFiltering && !inputText.trim() && value !== '') {
          onChange('');
        }
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isOpen, allowEmpty, isFiltering, inputText, value, onChange]);

  const trimmedQuery = isFiltering ? inputText.trim() : '';
  const normalizedQuery = useMemo(
    () => normalizeSearchText(trimmedQuery),
    [trimmedQuery]
  );

  const filteredOptions = useMemo(() => {
    if (!normalizedQuery) return options;
    return options.filter((opt) => {
      const target = normalizeSearchText(
        `${opt.label} ${opt.secondary ?? ''} ${opt.searchText ?? ''}`
      );
      return target.includes(normalizedQuery);
    });
  }, [options, normalizedQuery]);

  const hasExactMatch = useMemo(() => {
    if (!normalizedQuery) return false;
    return options.some(
      (opt) => normalizeSearchText(opt.label) === normalizedQuery
    );
  }, [options, normalizedQuery]);

  const canShowCreateNew =
    Boolean(onCreateNew) && trimmedQuery.length > 0 && !hasExactMatch;

  const closeDropdown = () => {
    setIsOpen(false);
    setAnimateIn(false);
    setIsFiltering(false);
  };

  const handleOpen = () => {
    if (disabled) return;
    setIsOpen(true);
    setIsFiltering(false);
    setInputText(selectedOption?.label ?? '');
    setHighlightedIndex(0);
  };

  const handleSelectOption = (opt: ComboboxOption<T>) => {
    onChange(opt.id);
    setInputText(opt.label);
    closeDropdown();
  };

  const handleSelectEmpty = () => {
    onChange('');
    setInputText('');
    closeDropdown();
  };

  const handleClear = () => {
    if (disabled) return;
    setInputText('');
    setIsFiltering(true);
    setHighlightedIndex(0);
    onChange('');
    if (allowEmpty && !isOpen) {
      closeDropdown();
    } else {
      setIsOpen(true);
      inputRef.current?.focus();
    }
  };

  const handleCreate = async () => {
    if (!onCreateNew || !trimmedQuery || creating) return;
    setCreating(true);
    try {
      await onCreateNew(trimmedQuery);
      closeDropdown();
    } finally {
      setCreating(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      if (isOpen) {
        e.stopPropagation();
        closeDropdown();
      }
      return;
    }

    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        handleOpen();
      }
      return;
    }

    if (!isOpen) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        filteredOptions.length > 0 ? (prev + 1) % filteredOptions.length : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        filteredOptions.length > 0
          ? (prev - 1 + filteredOptions.length) % filteredOptions.length
          : 0
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const targetOpt = filteredOptions[highlightedIndex];
      if (targetOpt) {
        handleSelectOption(targetOpt);
      } else if (canShowCreateNew) {
        void handleCreate();
      }
    }
  };

  const showClearButton = Boolean(displayValue) || Boolean(value);

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-text-secondary absolute left-3 pointer-events-none" />
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-label={ariaLabel}
          aria-expanded={isOpen}
          aria-autocomplete="list"
          autoComplete="off"
          disabled={disabled}
          required={required && !value}
          placeholder={placeholder}
          value={displayValue}
          onFocus={(e) => {
            handleOpen();
            if (e.currentTarget.value) {
              e.currentTarget.select();
            }
          }}
          onClick={handleOpen}
          onChange={(e) => {
            const nextVal = e.target.value;
            setInputText(nextVal);
            setIsFiltering(true);
            setHighlightedIndex(0);
            setIsOpen(true);
            if (nextVal.trim() === '' && allowEmpty && value !== '') {
              onChange('');
            }
          }}
          onKeyDown={handleKeyDown}
          className="w-full min-h-[44px] pl-9 pr-10 py-2 rounded-xl bg-bg-primary border border-border-subtle text-sm text-text-primary placeholder:text-text-secondary/60 focus:border-accent-sand/60 focus:outline-none disabled:opacity-50"
        />

        {showClearButton && !disabled && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleClear}
            aria-label="Limpiar selección"
            className="absolute right-1.5 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-elevated transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {isOpen && (
        <div
          role="listbox"
          className={`absolute left-0 right-0 mt-1.5 z-50 rounded-xl bg-bg-surface border border-border-subtle shadow-2xl max-h-56 overflow-y-auto overscroll-contain divide-y divide-border-subtle/50 transition-[opacity,transform] duration-150 origin-top ${
            animateIn ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-1'
          }`}
        >
          {canShowCreateNew && (
            <button
              type="button"
              disabled={creating}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => void handleCreate()}
              className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center gap-2 text-left bg-accent-sand/10 hover:bg-accent-sand/20 text-accent-sand text-xs font-display font-bold transition-colors disabled:opacity-50"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {creating
                  ? 'Creando...'
                  : formatCreateNewLabel
                    ? formatCreateNewLabel(trimmedQuery)
                    : `Crear "${trimmedQuery}"`}
              </span>
            </button>
          )}

          {allowEmpty && emptyOptionLabel && !normalizedQuery && (
            <button
              type="button"
              role="option"
              aria-selected={value === ''}
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleSelectEmpty}
              className={`w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left text-xs transition-colors ${
                value === ''
                  ? 'bg-bg-elevated text-accent-sand font-semibold'
                  : 'text-text-secondary hover:bg-bg-elevated/70 hover:text-text-primary'
              }`}
            >
              <span className="truncate">{emptyOptionLabel}</span>
              {value === '' && <Check className="w-3.5 h-3.5 shrink-0" />}
            </button>
          )}

          {filteredOptions.length === 0 ? (
            !canShowCreateNew && (
              <div className="px-3.5 py-3 text-xs text-text-secondary text-center">
                {noResultsText}
              </div>
            )
          ) : (
            filteredOptions.map((opt, idx) => {
              const isSelected = opt.id === value;
              const isHighlighted = idx === highlightedIndex;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSelectOption(opt)}
                  className={`w-full min-h-[44px] px-3.5 py-2 flex items-center justify-between gap-2 text-left transition-colors ${
                    isSelected
                      ? 'bg-accent-sand/15 text-text-primary'
                      : isHighlighted
                        ? 'bg-bg-elevated/80 text-text-primary'
                        : 'hover:bg-bg-elevated/60 text-text-primary'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-semibold truncate">
                        {opt.label}
                      </span>
                      {opt.badge && (
                        <span
                          className={`px-1.5 py-0.2 rounded border text-[9px] font-display font-bold uppercase tracking-wider shrink-0 ${
                            BADGE_CLASSES[opt.badge.variant ?? 'neutral']
                          }`}
                        >
                          {opt.badge.text}
                        </span>
                      )}
                    </div>
                    {opt.secondary && (
                      <p className="text-[11px] text-text-secondary truncate tabular-nums-data">
                        {opt.secondary}
                      </p>
                    )}
                  </div>
                  {isSelected && (
                    <Check className="w-4 h-4 text-accent-sand shrink-0" />
                  )}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
