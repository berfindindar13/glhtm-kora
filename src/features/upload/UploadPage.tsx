import {
  type DragEvent,
  type FormEvent,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  Field,
  Icon,
  Input,
  ProgressBar,
  SectionLabel,
  Select,
  Textarea,
} from '../../components/ui';
import {
  formatBytes,
  getVideoLanguageLabel,
  MAX_THUMBNAIL_SIZE_BYTES,
  MAX_VIDEO_SIZE_BYTES,
  SECONDARY_VIDEO_QUALITIES,
  TOPICS,
  VIDEO_LANGUAGES,
  VIDEO_LICENSES,
  type SecondaryVideoQuality,
  type TopicId,
  type VideoLicense,
} from '../../lib/constants';
import { isSupabaseConfigured } from '../../lib/supabase';
import { useAuth } from '../auth/useAuth';
import {
  isLikelyNetworkError,
  reportNetworkOffline,
  useOnlineStatus,
} from '../offline/useOnlineStatus';
import { uploadLesson, type UploadProgressState } from './uploadService';

interface UploadFieldErrors {
  title?: string;
  description?: string;
  mainFile?: string;
  secondaryFile?: string;
  thumbnailFile?: string;
}

function isValidVideoFile(file: File): boolean {
  return file.type.startsWith('video/');
}

function isValidImageFile(file: File): boolean {
  return file.type.startsWith('image/');
}

function getVideoFileError(
  file: File,
  t: (key: string) => string,
): string | null {
  if (!isValidVideoFile(file)) return t('upload.errors.videoTypeOnly');
  if (file.size > MAX_VIDEO_SIZE_BYTES) return t('upload.errors.videoTooLarge');
  return null;
}

function getThumbnailFileError(
  file: File,
  t: (key: string) => string,
): string | null {
  if (!isValidImageFile(file)) return t('upload.errors.thumbnailTypeOnly');
  if (file.size > MAX_THUMBNAIL_SIZE_BYTES) {
    return t('upload.errors.thumbnailTooLarge');
  }
  return null;
}

export function UploadPage() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const { isOnline } = useOnlineStatus();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [language, setLanguage] = useState<string>(VIDEO_LANGUAGES[0].code);
  const [topic, setTopic] = useState<TopicId>(TOPICS[0]);
  const [license, setLicense] = useState<VideoLicense>('CC BY');

  const [mainFile, setMainFile] = useState<File | null>(null);
  const [secondaryFile, setSecondaryFile] = useState<File | null>(null);
  const [secondaryQuality, setSecondaryQuality] =
    useState<SecondaryVideoQuality>('360p');
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [thumbnailPreviewUrl, setThumbnailPreviewUrl] = useState<string | null>(
    null,
  );

  const [dragActiveMain, setDragActiveMain] = useState(false);
  const [dragActiveSecondary, setDragActiveSecondary] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<UploadFieldErrors>({});
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<UploadProgressState | null>(null);
  const [submittedTitle, setSubmittedTitle] = useState<string | null>(null);

  const mainInputRef = useRef<HTMLInputElement | null>(null);
  const secondaryInputRef = useRef<HTMLInputElement | null>(null);
  const thumbnailInputRef = useRef<HTMLInputElement | null>(null);

  // Manage thumbnail live preview object URL cleanly and revoke on change/unmount.
  useEffect(() => {
    if (!thumbnailFile || !isValidImageFile(thumbnailFile)) {
      setThumbnailPreviewUrl(null);
      return;
    }

    const url = URL.createObjectURL(thumbnailFile);
    setThumbnailPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [thumbnailFile]);

  if (!isSupabaseConfigured) {
    return (
      <section className="space-y-4 text-start">
        <SectionLabel>{t('upload.kicker')}</SectionLabel>
        <h1 className="heading-page text-ink">{t('routes.uploadTitle')}</h1>
        <Alert variant="warning">{t('auth.notConfiguredBody')}</Alert>
      </section>
    );
  }

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setLanguage(VIDEO_LANGUAGES[0].code);
    setTopic(TOPICS[0]);
    setLicense('CC BY');
    setMainFile(null);
    setSecondaryFile(null);
    setSecondaryQuality('360p');
    setThumbnailFile(null);
    setFieldErrors({});
    setUploadError(null);
    setProgress(null);
    if (mainInputRef.current) mainInputRef.current.value = '';
    if (secondaryInputRef.current) secondaryInputRef.current.value = '';
    if (thumbnailInputRef.current) thumbnailInputRef.current.value = '';
  };

  const handleUploadAnother = () => {
    resetForm();
    setSubmittedTitle(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const clearFieldError = (key: keyof UploadFieldErrors) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleSelectMainFile = (file: File | null) => {
    setMainFile(file);
    setUploadError(null);
    if (!file) {
      clearFieldError('mainFile');
      return;
    }
    const err = getVideoFileError(file, t);
    setFieldErrors((prev) => ({
      ...prev,
      mainFile: err ?? undefined,
    }));
  };

  const handleSelectSecondaryFile = (file: File | null) => {
    setSecondaryFile(file);
    setUploadError(null);
    if (!file) {
      clearFieldError('secondaryFile');
      return;
    }
    const err = getVideoFileError(file, t);
    setFieldErrors((prev) => ({
      ...prev,
      secondaryFile: err ?? undefined,
    }));
  };

  const handleSelectThumbnailFile = (file: File | null) => {
    setThumbnailFile(file);
    setUploadError(null);
    if (!file) {
      clearFieldError('thumbnailFile');
      return;
    }
    const err = getThumbnailFileError(file, t);
    setFieldErrors((prev) => ({
      ...prev,
      thumbnailFile: err ?? undefined,
    }));
  };

  const validateAll = (): UploadFieldErrors => {
    const errors: UploadFieldErrors = {};

    if (!title.trim()) {
      errors.title = t('upload.errors.titleRequired');
    }
    if (!description.trim()) {
      errors.description = t('upload.errors.descriptionRequired');
    }
    if (!mainFile) {
      errors.mainFile = t('upload.errors.mainFileRequired');
    } else {
      const mainErr = getVideoFileError(mainFile, t);
      if (mainErr) errors.mainFile = mainErr;
    }

    if (secondaryFile) {
      const secErr = getVideoFileError(secondaryFile, t);
      if (secErr) errors.secondaryFile = secErr;
    }

    if (thumbnailFile) {
      const thumbErr = getThumbnailFileError(thumbnailFile, t);
      if (thumbErr) errors.thumbnailFile = thumbErr;
    }

    return errors;
  };

  const handleDropMain = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragActiveMain(false);
    if (uploading) return;
    const dropped = event.dataTransfer.files?.[0] ?? null;
    if (dropped) {
      handleSelectMainFile(dropped);
    }
  };

  const handleDropSecondary = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragActiveSecondary(false);
    if (uploading) return;
    const dropped = event.dataTransfer.files?.[0] ?? null;
    if (dropped) {
      handleSelectSecondaryFile(dropped);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setUploadError(null);
    setSubmittedTitle(null);

    if (!isOnline) {
      setUploadError(t('offline.needsInternetUpload'));
      return;
    }

    const errors = validateAll();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});

    if (!session?.user.id || !mainFile) {
      setUploadError(t('upload.errors.uploadFailed'));
      return;
    }

    setUploading(true);
    setProgress({ stage: 'preparing', percent: 2 });

    const currentTitle = title.trim();

    try {
      await uploadLesson(
        {
          teacherId: session.user.id,
          title: currentTitle,
          description: description.trim(),
          language,
          topic,
          license,
          mainFile,
          secondaryFile,
          secondaryQuality: secondaryFile ? secondaryQuality : undefined,
          thumbnailFile,
        },
        (state) => {
          setProgress(state);
        },
      );

      resetForm();
      setSubmittedTitle(currentTitle);
    } catch (error) {
      console.error('Lesson upload failed:', error);
      if (isLikelyNetworkError(error)) {
        reportNetworkOffline();
        setUploadError(t('offline.needsInternetUpload'));
      } else {
        setUploadError(t('upload.errors.uploadFailed'));
      }
    } finally {
      setUploading(false);
      setProgress(null);
    }
  };

  const mainFileValid = mainFile !== null && !getVideoFileError(mainFile, t);
  const secondaryFileValid =
    secondaryFile !== null && !getVideoFileError(secondaryFile, t);
  const thumbnailFileValid =
    thumbnailFile !== null && !getThumbnailFileError(thumbnailFile, t);

  const totalSelectedBytes =
    (mainFile?.size ?? 0) +
    (secondaryFile?.size ?? 0) +
    (thumbnailFile?.size ?? 0);

  return (
    <section className="space-y-6 pb-24 text-start md:pb-4">
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <SectionLabel>{t('upload.kicker')}</SectionLabel>
          <h1 className="heading-page text-ink">{t('routes.uploadTitle')}</h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
            {t('upload.subtitle')}
          </p>
        </div>

        <ButtonLink to="/my-videos" variant="secondary" size="sm">
          <Icon name="book" size={16} />
          <span>{t('nav.myVideos')}</span>
        </ButtonLink>
      </div>

      {/* Offline banner */}
      {!isOnline && (
        <Alert
          variant="warning"
          icon="wifi-off"
          title={t('offline.needsInternetTitle')}
          actions={
            <ButtonLink to="/library" variant="secondary" size="sm">
              {t('nav.library')}
            </ButtonLink>
          }
        >
          {t('offline.needsInternetUpload')}
        </Alert>
      )}

      {/* Success card */}
      {submittedTitle && (
        <Alert
          variant="success"
          title={t('upload.successTitle')}
          actions={
            <>
              <ButtonLink to="/my-videos" variant="primary" size="sm">
                <Icon name="book" size={15} />
                <span>{t('upload.goToMyVideos')}</span>
              </ButtonLink>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleUploadAnother}
              >
                <Icon name="upload" size={15} />
                <span>{t('upload.uploadAnother')}</span>
              </Button>
            </>
          }
        >
          {t('upload.successBody', { title: submittedTitle })}
        </Alert>
      )}

      {/* Upload error alert */}
      {uploadError && <Alert variant="danger">{uploadError}</Alert>}

      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="space-y-6"
        noValidate
      >
        {/* STEP 1: Video files */}
        <Card padding="md" className="space-y-5">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-extrabold text-on-accent">
              1
            </span>
            <h2 className="heading-section text-ink">
              {t('upload.step1Title')}
            </h2>
          </div>

          {/* Main video drop-zone */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-ink">
                {t('upload.mainFileLabel')} *
              </span>
              {mainFile && mainFileValid && (
                <Badge variant="success">
                  <Icon name="check-circle" size={13} />
                  <span>{t('upload.validFile')}</span>
                </Badge>
              )}
            </div>

            <label
              htmlFor="upload-main-file"
              onDragOver={(event) => {
                event.preventDefault();
                if (!uploading) setDragActiveMain(true);
              }}
              onDragLeave={() => setDragActiveMain(false)}
              onDrop={handleDropMain}
              className={[
                'flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-5 text-center transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent',
                uploading ? 'pointer-events-none opacity-60' : '',
                fieldErrors.mainFile
                  ? 'border-danger-border bg-danger-bg/40'
                  : dragActiveMain
                    ? 'border-accent bg-accent-soft'
                    : mainFileValid
                      ? 'border-success-border bg-success-bg/40'
                      : 'border-border-strong bg-bg hover:border-accent-border hover:bg-raised/40',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <input
                ref={mainInputRef}
                id="upload-main-file"
                type="file"
                accept="video/*"
                required
                disabled={uploading}
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null;
                  handleSelectMainFile(file);
                }}
                className="sr-only"
              />

              <span
                className={[
                  'flex h-11 w-11 items-center justify-center rounded-xl border',
                  mainFileValid
                    ? 'border-success-border bg-success-bg text-success-ink'
                    : 'border-border bg-raised text-accent-ink',
                ].join(' ')}
              >
                <Icon name={mainFileValid ? 'check-circle' : 'film'} size={20} />
              </span>

              {mainFile ? (
                <div className="max-w-full space-y-1">
                  <p className="break-all text-sm font-bold text-ink">
                    {mainFile.name}
                  </p>
                  <p className="text-xs text-muted">
                    {formatBytes(mainFile.size)} · {t('upload.dropzoneChange')}
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="text-sm font-bold text-ink">
                    {t('upload.dropzonePrompt')}
                  </p>
                  <p className="text-xs text-muted">
                    {t('upload.mainFileHint')}
                  </p>
                </div>
              )}
            </label>

            {fieldErrors.mainFile && (
              <p role="alert" className="text-xs font-medium text-danger-ink">
                {fieldErrors.mainFile}
              </p>
            )}
          </div>

          {/* Optional lower-quality video */}
          <div className="space-y-3 rounded-2xl border border-border bg-bg p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-ink">
                  {t('upload.secondaryFileLabel')}
                </p>
                <p className="text-xs text-muted">
                  {t('upload.secondaryFileHint')}
                </p>
              </div>

              {/* 240p / 360p segmented control */}
              <div
                role="radiogroup"
                aria-label={t('upload.secondaryQualityLabel')}
                className="inline-flex rounded-xl border border-border bg-surface p-1"
              >
                {SECONDARY_VIDEO_QUALITIES.map((q) => {
                  const active = secondaryQuality === q;
                  return (
                    <button
                      key={q}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      disabled={uploading}
                      onClick={() => setSecondaryQuality(q)}
                      className={[
                        'min-h-9 rounded-lg ps-3.5 pe-3.5 text-xs font-bold transition-colors disabled:opacity-60',
                        active
                          ? 'bg-accent text-on-accent'
                          : 'text-muted hover:text-ink',
                      ].join(' ')}
                    >
                      {q}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label
                htmlFor="upload-secondary-file"
                onDragOver={(event) => {
                  event.preventDefault();
                  if (!uploading) setDragActiveSecondary(true);
                }}
                onDragLeave={() => setDragActiveSecondary(false)}
                onDrop={handleDropSecondary}
                className={[
                  'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 text-xs font-semibold transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent',
                  uploading ? 'pointer-events-none opacity-60' : '',
                  dragActiveSecondary
                    ? 'border-accent bg-accent-soft text-ink'
                    : 'border-border-strong bg-surface text-ink hover:bg-raised',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <input
                  ref={secondaryInputRef}
                  id="upload-secondary-file"
                  type="file"
                  accept="video/*"
                  disabled={uploading}
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    handleSelectSecondaryFile(file);
                  }}
                  className="sr-only"
                />
                <Icon name="upload" size={15} />
                <span>
                  {secondaryFile
                    ? t('upload.dropzoneChange')
                    : t('upload.dropzonePrompt')}
                </span>
              </label>

              {secondaryFile && (
                <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 py-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Icon
                      name={secondaryFileValid ? 'check-circle' : 'alert-triangle'}
                      size={16}
                      className={
                        secondaryFileValid
                          ? 'text-success-ink'
                          : 'text-danger-ink'
                      }
                    />
                    <span className="truncate text-xs font-semibold text-ink">
                      {secondaryFile.name}
                    </span>
                    <Badge variant="neutral">
                      {secondaryQuality} · {formatBytes(secondaryFile.size)}
                    </Badge>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={uploading}
                    onClick={() => {
                      handleSelectSecondaryFile(null);
                      if (secondaryInputRef.current) {
                        secondaryInputRef.current.value = '';
                      }
                    }}
                    className="text-danger-ink hover:bg-danger-bg"
                  >
                    <Icon name="x" size={14} />
                    <span>{t('upload.removeFile')}</span>
                  </Button>
                </div>
              )}
            </div>

            {fieldErrors.secondaryFile && (
              <p role="alert" className="text-xs font-medium text-danger-ink">
                {fieldErrors.secondaryFile}
              </p>
            )}
          </div>

          {/* Optional thumbnail picker with live preview */}
          <div className="space-y-3 rounded-2xl border border-border bg-bg p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-ink">
                  {t('upload.thumbnailLabel')}
                </p>
                <p className="text-xs text-muted">
                  {t('upload.thumbnailHint')}
                </p>
              </div>
              <Badge variant="info">
                <Icon name="image" size={12} />
                <span>{t('upload.thumbnailAutoBadge')}</span>
              </Badge>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              {thumbnailPreviewUrl && thumbnailFileValid ? (
                <div className="aspect-video w-full max-w-44 shrink-0 overflow-hidden rounded-xl border border-border bg-raised">
                  <img
                    src={thumbnailPreviewUrl}
                    alt={t('upload.thumbnailPreviewAlt')}
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : (
                <div className="flex aspect-video w-full max-w-44 shrink-0 items-center justify-center rounded-xl border border-dashed border-border-strong bg-surface text-muted">
                  <Icon name="image" size={24} />
                </div>
              )}

              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
                <label
                  htmlFor="upload-thumbnail"
                  className={[
                    'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-border-strong bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:bg-raised focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent',
                    uploading ? 'pointer-events-none opacity-60' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <input
                    ref={thumbnailInputRef}
                    id="upload-thumbnail"
                    type="file"
                    accept="image/*"
                    disabled={uploading}
                    onChange={(event) => {
                      const file = event.target.files?.[0] ?? null;
                      handleSelectThumbnailFile(file);
                    }}
                    className="sr-only"
                  />
                  <Icon name="image" size={15} />
                  <span>
                    {thumbnailFile
                      ? t('upload.dropzoneChange')
                      : t('upload.thumbnailLabel')}
                  </span>
                </label>

                {thumbnailFile && (
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-xs text-muted">
                      {thumbnailFile.name} · {formatBytes(thumbnailFile.size)}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={uploading}
                      onClick={() => {
                        handleSelectThumbnailFile(null);
                        if (thumbnailInputRef.current) {
                          thumbnailInputRef.current.value = '';
                        }
                      }}
                      className="text-danger-ink hover:bg-danger-bg"
                    >
                      <Icon name="x" size={14} />
                      <span>{t('upload.removeFile')}</span>
                    </Button>
                  </div>
                )}
              </div>
            </div>

            {fieldErrors.thumbnailFile && (
              <p role="alert" className="text-xs font-medium text-danger-ink">
                {fieldErrors.thumbnailFile}
              </p>
            )}
          </div>
        </Card>

        {/* STEP 2: Lesson details */}
        <Card padding="md" className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-extrabold text-on-accent">
              2
            </span>
            <h2 className="heading-section text-ink">
              {t('upload.step2Title')}
            </h2>
          </div>

          <Field
            htmlFor="upload-title"
            label={`${t('upload.titleLabel')} *`}
            error={fieldErrors.title}
          >
            <Input
              id="upload-title"
              type="text"
              required
              disabled={uploading}
              invalid={Boolean(fieldErrors.title)}
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                clearFieldError('title');
              }}
              placeholder={t('upload.titlePlaceholder')}
            />
          </Field>

          <Field
            htmlFor="upload-description"
            label={`${t('upload.descriptionLabel')} *`}
            error={fieldErrors.description}
          >
            <Textarea
              id="upload-description"
              required
              rows={4}
              disabled={uploading}
              invalid={Boolean(fieldErrors.description)}
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
                clearFieldError('description');
              }}
              placeholder={t('upload.descriptionPlaceholder')}
            />
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field
              htmlFor="upload-language"
              label={`${t('upload.languageLabel')} *`}
            >
              <Select
                id="upload-language"
                disabled={uploading}
                value={language}
                onChange={(event) => setLanguage(event.target.value)}
              >
                {VIDEO_LANGUAGES.map((lang) => (
                  <option
                    key={lang.code}
                    value={lang.code}
                    className="bg-surface text-ink"
                  >
                    {lang.nativeName}
                  </option>
                ))}
              </Select>
            </Field>

            <Field
              htmlFor="upload-topic"
              label={`${t('upload.topicLabel')} *`}
            >
              <Select
                id="upload-topic"
                disabled={uploading}
                value={topic}
                onChange={(event) => setTopic(event.target.value as TopicId)}
              >
                {TOPICS.map((item) => (
                  <option
                    key={item}
                    value={item}
                    className="bg-surface text-ink"
                  >
                    {t(`topics.${item}`)}
                  </option>
                ))}
              </Select>
            </Field>

            <Field
              htmlFor="upload-license"
              label={`${t('upload.licenseLabel')} *`}
            >
              <Select
                id="upload-license"
                disabled={uploading}
                value={license}
                onChange={(event) =>
                  setLicense(event.target.value as VideoLicense)
                }
              >
                {VIDEO_LICENSES.map((lic) => (
                  <option key={lic} value={lic} className="bg-surface text-ink">
                    {lic}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </Card>

        {/* STEP 3: Review & submit */}
        <Card padding="md" className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-extrabold text-on-accent">
              3
            </span>
            <h2 className="heading-section text-ink">
              {t('upload.step3Title')}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-bg p-4 text-sm sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                {t('upload.titleLabel')}
              </p>
              <p className="font-bold text-ink">
                {title.trim() || t('upload.reviewEmptyTitle')}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <Badge variant="neutral">
                  {getVideoLanguageLabel(language)}
                </Badge>
                <Badge variant="neutral">{t(`topics.${topic}`)}</Badge>
                <Badge variant="neutral">{license}</Badge>
              </div>
            </div>

            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-muted">
                {t('upload.reviewMainVideo')}
              </p>
              <p className="truncate text-xs font-medium text-ink">
                {mainFile
                  ? `${mainFile.name} · ${formatBytes(mainFile.size)}`
                  : t('upload.reviewNone')}
              </p>
            </div>

            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-muted">
                {t('upload.reviewSecondaryVideo')}
              </p>
              <p className="truncate text-xs font-medium text-ink">
                {secondaryFile
                  ? `${secondaryQuality} · ${formatBytes(secondaryFile.size)}`
                  : t('upload.reviewNone')}
              </p>
            </div>

            <div className="space-y-0.5 sm:col-span-2">
              <p className="text-xs font-semibold text-muted">
                {t('upload.reviewThumbnail')}
              </p>
              <p className="truncate text-xs font-medium text-ink">
                {thumbnailFile
                  ? `${thumbnailFile.name} · ${formatBytes(thumbnailFile.size)}`
                  : t('upload.reviewAutoThumbnail')}
              </p>
            </div>
          </div>

          {uploading && progress && (
            <div className="space-y-2 rounded-2xl border border-accent-border bg-accent-soft p-4" aria-live="polite">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-ink">
                <span>{t(`upload.stages.${progress.stage}`)}</span>
                <span>{progress.percent}%</span>
              </div>
              <ProgressBar
                value={progress.percent}
                label={t(`upload.stages.${progress.stage}`)}
                tone="accent"
              />
            </div>
          )}

          {/* Desktop inline submit row */}
          <div className="hidden items-center justify-between gap-3 pt-1 md:flex">
            <span className="text-xs text-muted">
              {totalSelectedBytes > 0 ? formatBytes(totalSelectedBytes) : ''}
            </span>
            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={uploading}
              disabled={!isOnline}
            >
              <Icon name="upload" size={18} />
              <span>
                {uploading ? t('upload.submitting') : t('upload.submitButton')}
              </span>
            </Button>
          </div>
        </Card>

        {/* Mobile sticky submit bar (sits cleanly above mobile bottom nav) */}
        <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t border-border bg-surface px-4 py-3 md:hidden">
          <div className="mx-auto flex max-w-[1100px] items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              {uploading && progress ? (
                <p className="truncate text-xs font-bold text-accent-ink">
                  {t(`upload.stages.${progress.stage}`)} ({progress.percent}%)
                </p>
              ) : (
                <p className="truncate text-xs text-muted">
                  {mainFile
                    ? formatBytes(totalSelectedBytes)
                    : t('upload.reviewNone')}
                </p>
              )}
            </div>
            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={uploading}
              disabled={!isOnline}
              className="shrink-0"
            >
              <Icon name="upload" size={16} />
              <span>
                {uploading ? t('upload.submitting') : t('upload.submitButton')}
              </span>
            </Button>
          </div>
        </div>
      </form>
    </section>
  );
}
