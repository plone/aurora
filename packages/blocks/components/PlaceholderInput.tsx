import { useId, useState, type ComponentType, type KeyboardEvent } from 'react';
import { ArrowrightIcon } from '@plone/icons';

type PlaceholderInputProps = {
  /** The accessible name of the field. */
  label: string;
  placeholder: string;
  submitLabel: string;
  /** Shown when `onSubmit` refuses the value. */
  errorMessage: string;
  icon?: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  /** A stored value that the block can't show, to correct it. */
  invalidValue?: string;
  /** Fills the block with the value, or returns `false` to refuse it. */
  onSubmit: (value: string) => boolean;
};

/**
 * The text field of a block placeholder, with a round button that submits it.
 * Enter submits it too.
 */
const PlaceholderInput = (props: PlaceholderInputProps) => {
  const {
    label,
    placeholder,
    submitLabel,
    errorMessage,
    icon: Icon,
    invalidValue = '',
    onSubmit,
  } = props;
  const [value, setValue] = useState(invalidValue);
  const [invalid, setInvalid] = useState(!!invalidValue);
  const errorId = useId();

  const submit = () => {
    const trimmed = value.trim();
    if (trimmed) setInvalid(!onSubmit(trimmed));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // The block editor around the field mustn't see its keys.
    event.stopPropagation();
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    event.preventDefault();
    submit();
  };

  return (
    <div className="block-placeholder-input">
      <div className="block-placeholder-input__row">
        <div className="block-placeholder-input__field">
          {Icon ? (
            <Icon className="block-placeholder-input__icon" aria-hidden />
          ) : null}
          <input
            type="text"
            aria-label={label}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? errorId : undefined}
            placeholder={placeholder}
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setInvalid(false);
            }}
            onKeyDown={onKeyDown}
          />
        </div>
        <button
          type="button"
          className="block-placeholder-input__submit"
          aria-label={submitLabel}
          onClick={submit}
        >
          <ArrowrightIcon aria-hidden />
        </button>
      </div>
      {invalid ? (
        <p id={errorId} className="block-placeholder-input__error" role="alert">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
};

export default PlaceholderInput;
