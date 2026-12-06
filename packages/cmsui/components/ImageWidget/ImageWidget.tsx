import { useCallback, useMemo, useRef, useState, type DragEvent } from 'react';
import { Button, DialogTrigger, Input } from '@plone/quanta';
import type { TextFieldProps as QuantaTextFieldProps } from '@plone/quanta';
import {
  ArrowrightIcon,
  BinIcon,
  FolderIcon,
  ImageIcon,
  UploadIcon,
  WorldIcon,
} from '@plone/icons';
import type { Brain } from '@plone/types';
import { Description, FieldError, Label } from '../Field/Field';
import { setByPath, useOptionalFormContext } from '@plone/helpers';
import { useWidgetContext } from '../Form/WidgetContext';
import { ObjectBrowserModal } from '../ObjectBrowserWidget/ObjectBrowserModal';
import {
  ObjectBrowserProvider,
  useObjectBrowserContext,
} from '../ObjectBrowserWidget/ObjectBrowserContext';

type BaseFormFieldProps = Pick<
  QuantaTextFieldProps,
  'label' | 'description' | 'errorMessage' | 'placeholder'
>;

type ImageChangeExtras = {
  title?: string;
  image_field?: string;
  image_scales?: Record<string, unknown>;
};

type ImageInputChange = (
  id: string,
  value: string | null,
  extras?: ImageChangeExtras,
) => void;

type ImageWidgetChange = (
  value: string | null,
  extras?: ImageChangeExtras,
) => void;

type CommonImageInputProps = {
  className?: string;
  imageSize?: string;
  value?: unknown;
  defaultValue?: unknown;
  selected?: boolean;
  hideLinkPicker?: boolean;
  hideObjectBrowserPicker?: boolean;
  restrictFileUpload?: boolean;
  objectBrowserPickerType?: 'single' | 'multiple' | 'image';
  placeholderLinkInput?: string;
  onFocus?: () => void;
  uploadPath?: string;
  currentPath?: string;
};

type ImageInputProps = CommonImageInputProps & {
  id: string;
  onChange: ImageInputChange;
};

type ImageWidgetProps = BaseFormFieldProps &
  CommonImageInputProps & {
    onChange?: ImageWidgetChange;
    error?: Array<unknown>;
    /**
     * The details of a picked image (`image_field`, `image_scales`, `title`)
     * to also store, in the form fields of the same name. Block schemas set
     * it as a widget option, for example on the image block's `url` field.
     */
    extraFields?: Array<keyof ImageChangeExtras>;
  };

type CreateContentResponse = {
  '@id'?: string;
  title?: string;
  message?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object';
}

function parseCreateContentResponse(value: unknown): CreateContentResponse {
  if (!isRecord(value)) return {};

  if (
    typeof value['@id'] === 'string' ||
    typeof value.title === 'string' ||
    typeof value.message === 'string'
  ) {
    return value as CreateContentResponse;
  }

  if (isRecord(value.data)) {
    return parseCreateContentResponse(value.data);
  }

  return {};
}

async function parseJsonSafe(response: Response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function normalizeImageValue(value: unknown): string {
  if (typeof value === 'string') return value;

  if (Array.isArray(value) && value[0] && isRecord(value[0])) {
    const first = value[0];
    return typeof first['@id'] === 'string' ? first['@id'] : '';
  }

  if (isRecord(value) && typeof value['@id'] === 'string') {
    return value['@id'];
  }

  return '';
}

function isInternalUrl(url: string) {
  return url.startsWith('/');
}

function getPreviewSrc(url: string, imageSize: string) {
  if (!url) return '';
  return isInternalUrl(url) ? `${url}/@@images/image/${imageSize}` : url;
}

function getBasePath(path: string) {
  const cleanPath = path.split('?')[0].split('#')[0] || '/';
  const segments = cleanPath.split('/').filter(Boolean);

  if (segments.length <= 1) return '/';
  return `/${segments.slice(0, -1).join('/')}`;
}

function readFileAsDataURL(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () =>
      reject(reader.error || new Error('File read failed'));
    reader.readAsDataURL(file);
  });
}

function parseDataUrl(dataUrl: string) {
  const match = dataUrl.match(/^data:(.*?);base64,(.*)$/);
  if (!match) return null;

  return {
    contentType: match[1],
    data: match[2],
  };
}

// The round 36px action buttons of the empty placeholder.
const placeholderButtonClassName =
  'flex size-9 shrink-0 items-center justify-center p-2';

function ObjectBrowserButton({
  title,
  onBeforeOpen,
}: {
  title: string;
  onBeforeOpen?: () => void;
}) {
  const { open, setOpen } = useObjectBrowserContext();

  return (
    <DialogTrigger isOpen={open} onOpenChange={setOpen}>
      <Button
        aria-label={title}
        className={placeholderButtonClassName}
        type="button"
        variant="icon"
        onPress={onBeforeOpen}
      >
        <FolderIcon className="size-5" />
      </Button>
      <ObjectBrowserModal />
    </DialogTrigger>
  );
}

function ImageInputBase({
  className,
  imageSize = 'teaser',
  selected = true,
  hideLinkPicker = false,
  hideObjectBrowserPicker = false,
  restrictFileUpload = false,
  objectBrowserPickerType = 'single',
  placeholderLinkInput,
  onFocus,
  uploadPath,
  currentPath,
  value,
  defaultValue,
  onValueChange,
}: CommonImageInputProps & {
  onValueChange: (value: string | null, extras?: ImageChangeExtras) => void;
}) {
  const resolvedValue = value !== undefined ? value : defaultValue;
  const imageValue = normalizeImageValue(resolvedValue);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string>('');
  const [linkValue, setLinkValue] = useState(imageValue);

  // Where the form is: the object browser starts there, and uploads go to
  // its container. Explicit paths win.
  const widgetContext = useWidgetContext();
  const resolvedCurrentPath = currentPath || widgetContext.path;
  const resolvedUploadPath =
    uploadPath ||
    (currentPath ? getBasePath(currentPath) : widgetContext.containerPath);
  const uploadAction = useMemo(
    () =>
      resolvedUploadPath === '/'
        ? '/@createContent'
        : `/@createContent${resolvedUploadPath}`,
    [resolvedUploadPath],
  );
  const objectBrowserMode =
    objectBrowserPickerType === 'multiple' ? 'multiple' : 'single';

  const submitUpload = useCallback(
    async (file: File) => {
      if (!file || restrictFileUpload) return;
      if (!file.type.startsWith('image/')) {
        setUploadError('Please upload an image file');
        return;
      }

      setUploadError('');
      setIsUploading(true);

      try {
        const dataUrl = await readFileAsDataURL(file);
        const parsed = parseDataUrl(dataUrl);

        if (!parsed) {
          setUploadError('Could not parse the selected file');
          setIsUploading(false);
          return;
        }

        // Keep this as a direct fetch: this widget treats `@createContent`
        // like an API endpoint and needs its raw JSON payload to update local
        // state. `useFetcher.submit` routes the action response through React
        // Router's data transport instead of exposing that API-ish shape.
        const response = await fetch(uploadAction, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'include',
          body: JSON.stringify({
            path: resolvedUploadPath,
            data: {
              '@type': 'Image',
              title: file.name,
              image: {
                data: parsed.data,
                encoding: 'base64',
                'content-type': parsed.contentType,
                filename: file.name,
              },
            },
          }),
        });

        const responseData = await parseJsonSafe(response);
        const result = parseCreateContentResponse(responseData);

        if (response.ok && typeof result?.['@id'] === 'string') {
          setUploadError('');
          onValueChange(result['@id'], {
            title: result.title,
          });
        } else {
          setUploadError(result?.message || 'Image upload failed');
        }
        setIsUploading(false);
      } catch {
        setUploadError('Could not read the selected file');
        setIsUploading(false);
      }
    },
    [restrictFileUpload, resolvedUploadPath, uploadAction, onValueChange],
  );

  const onDrop = useCallback(
    async (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setIsDragging(false);

      const file = event.dataTransfer.files?.[0];
      if (file) {
        await submitUpload(file);
      }
    },
    [submitUpload],
  );

  const onDragOver = useCallback((event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
  }, []);

  const onSelectInternalImage = useCallback(
    (selectedItems: Partial<Brain>[]) => {
      const selectedImage = selectedItems[0];
      if (selectedImage && typeof selectedImage['@id'] === 'string') {
        onValueChange(selectedImage['@id'], {
          title:
            typeof selectedImage.title === 'string'
              ? selectedImage.title
              : undefined,
          image_field: selectedImage.image_field,
          image_scales: selectedImage.image_scales ?? undefined,
        });
      }
    },
    [onValueChange],
  );

  if (imageValue) {
    return (
      <div
        className={`
          relative w-fit max-w-full overflow-hidden rounded-md border border-quanta-azure
          bg-quanta-snow
          ${className || ''}
        `}
      >
        {selected && (
          <div className="absolute top-2 right-2 z-10">
            <Button
              aria-label="Clear image"
              size="L"
              type="button"
              variant="icon"
              onPress={() => onValueChange(null)}
            >
              <BinIcon />
            </Button>
          </div>
        )}
        {/*
          The whole image, in its proportions and never larger than the
          scale: the box fits around it, at most 320px high and as wide as
          the form.
        */}
        <img
          className="block h-auto max-h-80 w-auto max-w-full"
          src={getPreviewSrc(imageValue, imageSize)}
          alt=""
        />
      </div>
    );
  }

  const submitLink = () => {
    const nextValue = linkValue.trim();
    onValueChange(nextValue || null);
  };

  return (
    <div
      className={`
        flex flex-col items-center gap-2 rounded-md bg-quanta-arctic px-4 py-6 text-center
        ${isDragging ? 'inset-ring-3 inset-ring-quanta-cobalt' : ''}
        ${className || ''}
      `}
      onDrop={onDrop}
      onDragOver={onDragOver}
      onDragEnter={() => !restrictFileUpload && setIsDragging(true)}
      onDragLeave={() => setIsDragging(false)}
      role="group"
      aria-label="Add an image"
    >
      <div
        className={`
          flex size-30 shrink-0 items-center justify-center rounded-full bg-quanta-azure
          text-quanta-royal
        `}
      >
        <ImageIcon className="size-12" />
      </div>
      <p className="-mt-1.25 text-xl/[25px] font-bold text-quanta-iron">
        {isDragging ? 'Drop an image to upload' : 'Add your image'}
      </p>

      <div className="flex w-full flex-wrap items-center justify-center gap-3">
        {!hideObjectBrowserPicker && (
          <ObjectBrowserProvider
            config={{
              mode: objectBrowserMode,
              selectedItemAttrs: [
                '@id',
                'title',
                'image_field',
                'image_scales',
              ],
              onChange: onSelectInternalImage,
              initialPath: resolvedCurrentPath,
              title: 'Pick an existing image',
              widgetOptions: {
                pattern_options: {
                  selectableTypes: ['Image'],
                },
              },
            }}
          >
            <ObjectBrowserButton
              title="Pick an existing image"
              onBeforeOpen={onFocus}
            />
          </ObjectBrowserProvider>
        )}

        {!restrictFileUpload && (
          <>
            <Button
              aria-label="Upload an image"
              className={placeholderButtonClassName}
              type="button"
              variant="icon"
              onPress={() => {
                onFocus?.();
                fileInputRef.current?.click();
              }}
            >
              <UploadIcon className="size-5" />
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) submitUpload(file);
                event.currentTarget.value = '';
              }}
            />
          </>
        )}

        {!hideLinkPicker && (
          <>
            <div
              className={`
                flex h-9 max-w-90 min-w-0 flex-1 basis-48 items-center gap-3 rounded-md
                bg-quanta-air pl-3 text-quanta-sapphire
              `}
            >
              <WorldIcon className="size-4.5 shrink-0" />
              <Input
                aria-label="Image URL"
                className={`
                  h-full rounded-none bg-transparent px-0 py-0 font-medium
                  placeholder:text-quanta-sapphire
                  hover:bg-transparent
                  focus:bg-transparent
                  active:bg-transparent
                `}
                value={linkValue}
                onChange={(event) => {
                  setLinkValue(event.target.value);
                }}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return;
                  event.preventDefault();
                  submitLink();
                }}
                placeholder={placeholderLinkInput || 'Type a URL…'}
              />
            </div>
            <Button
              aria-label="Use this image URL"
              className={placeholderButtonClassName}
              type="button"
              variant="primary"
              accent
              onPress={() => {
                if (linkValue.trim()) submitLink();
              }}
            >
              <ArrowrightIcon className="size-5" />
            </Button>
          </>
        )}
      </div>

      {isUploading && (
        <p className="text-sm text-quanta-pigeon">Uploading image...</p>
      )}
      {uploadError && (
        <p className="text-sm text-quanta-candy">{uploadError}</p>
      )}
    </div>
  );
}

export function ImageInput(props: ImageInputProps) {
  const { id, onChange, ...rest } = props;

  return (
    <ImageInputBase
      {...rest}
      onValueChange={(value, extras) => onChange(id, value, extras)}
    />
  );
}

export default function ImageWidget(props: ImageWidgetProps) {
  const {
    label,
    description,
    errorMessage,
    error,
    onChange,
    className,
    extraFields,
    ...rest
  } = props;
  const form = useOptionalFormContext();

  const fieldError =
    typeof errorMessage === 'string'
      ? errorMessage
      : (error?.filter(Boolean).join(', ') ?? '');

  return (
    <div className="group mb-4 flex flex-col gap-1">
      {label && <Label>{label}</Label>}

      <ImageInputBase
        {...rest}
        className={className}
        value={props.value}
        currentPath={rest.currentPath}
        onValueChange={(value, extras) => {
          // Store the declared details of the picked image in their own
          // fields, in one change, before the field itself.
          if (form && extraFields?.length) {
            form.setValues(
              extraFields.reduce(
                (values, field) => setByPath(values, field, extras?.[field]),
                form.getValues(),
              ),
            );
          }
          onChange?.(value, extras);
        }}
      />

      {description && <Description>{description}</Description>}
      <FieldError>{fieldError}</FieldError>
    </div>
  );
}

ImageWidget.displayName = 'ImageWidget';

/**
 * Picks the image of a relation field, such as the preview image of a page:
 * an image of the site, picked with the object browser or uploaded. It takes
 * no URL, since a relation can't point outside the site.
 */
export function ImageRelationWidget(props: ImageWidgetProps) {
  return <ImageWidget {...props} hideLinkPicker />;
}

ImageRelationWidget.displayName = 'ImageRelationWidget';
