import { type FormEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import {
  formatBytes,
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
import {
  uploadLesson,
  type UploadProgressState,
} from './uploadService';

function isValidVideoFile(file: File): boolean {
  return file.type.startsWith('video/');
}

function isValidImageFile(file: File): boolean {
  return file.type.startsWith('image/');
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

  const [validationError, setValidationError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<UploadProgressState | null>(null);
  const [submittedTitle, setSubmittedTitle] = useState<string | null>(null);

  const mainInputRef = useRef<HTMLInputElement | null>(null);
  const secondaryInputRef = useRef<HTMLInputElement | null>(null);
  const thumbnailInputRef = useRef<HTMLInputElement | null>(null);

  if (!isSupabaseConfigured) {
    return (
      <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-start shadow-xs">
        <h1 className="text-xl font-semibold text-amber-950">
          {t('routes.uploadTitle')}
        </h1>
        <p className="mt-2 text-sm text-amber-900">
          {t('auth.notConfiguredBody')}
        </p>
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
    if (mainInputRef.current) mainInputRef.current.value = '';
    if (secondaryInputRef.current) secondaryInputRef.current.value = '';
    if (thumbnailInputRef.current) thumbnailInputRef.current.value = '';
  };

  const validate = (): string | null => {
    if (!title.trim()) return t('upload.errors.titleRequired');
    if (!description.trim()) return t('upload.errors.descriptionRequired');
    if (!mainFile) return t('upload.errors.mainFileRequired');
    if (!isValidVideoFile(mainFile)) return t('upload.errors.videoTypeOnly');
    if (mainFile.size > MAX_VIDEO_SIZE_BYTES) {
      return t('upload.errors.videoTooLarge');
    }

    if (secondaryFile) {
      if (!isValidVideoFile(secondaryFile)) {
        return t('upload.errors.videoTypeOnly');
      }
      if (secondaryFile.size > MAX_VIDEO_SIZE_BYTES) {
        return t('upload.errors.videoTooLarge');
      }
    }

    if (thumbnailFile) {
      if (!isValidImageFile(thumbnailFile)) {
        return t('upload.errors.thumbnailTypeOnly');
      }
      if (thumbnailFile.size > MAX_THUMBNAIL_SIZE_BYTES) {
        return t('upload.errors.thumbnailTooLarge');
      }
    }

    return null;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidationError(null);
    setUploadError(null);
    setSubmittedTitle(null);

    if (!isOnline) {
      setUploadError(t('offline.needsInternetUpload'));
      return;
    }

    const err = validate();
    if (err) {
      setValidationError(err);
      return;
    }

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

      setSubmittedTitle(currentTitle);
      resetForm();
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

  return (
    <section className="space-y-4 text-start">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            {t('routes.uploadTitle')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{t('upload.subtitle')}</p>
        </div>
        <Link
          to="/my-videos"
          className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white ps-3 pe-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
        >
          {t('nav.myVideos')}
        </Link>
      </div>

      {!isOnline && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-start text-sm text-amber-950"
        >
          <p className="font-semibold">{t('offline.needsInternetTitle')}</p>
          <p className="mt-1 text-xs text-amber-900">
            {t('offline.needsInternetUpload')}
          </p>
          <div className="mt-3">
            <Link
              to="/library"
              className="inline-flex min-h-11 items-center rounded-lg border border-amber-300 bg-white ps-4 pe-4 text-xs font-medium text-amber-950 hover:bg-amber-100"
            >
              {t('nav.library')}
            </Link>
          </div>
        </div>
      )}

      {submittedTitle && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-start"
        >
          <h2 className="text-sm font-semibold text-emerald-950">
            {t('upload.successTitle')}
          </h2>
          <p className="mt-1 text-sm text-emerald-900">
            {t('upload.successBody', { title: submittedTitle })}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link
              to="/my-videos"
              className="inline-flex min-h-11 items-center rounded-lg bg-emerald-900 ps-3.5 pe-3.5 text-xs font-medium text-white hover:bg-emerald-800"
            >
              {t('upload.goToMyVideos')}
            </Link>
          </div>
        </div>
      )}

      {(validationError || uploadError) && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-start text-sm text-rose-900"
        >
          {validationError ?? uploadError}
        </div>
      )}

      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
        noValidate
      >
        <div>
          <label
            htmlFor="upload-title"
            className="block text-sm font-medium text-slate-800"
          >
            {t('upload.titleLabel')} *
          </label>
          <input
            id="upload-title"
            type="text"
            required
            disabled={uploading}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={t('upload.titlePlaceholder')}
            className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white ps-3 pe-3 text-sm text-slate-900 focus:border-slate-900 focus:ring-2 focus:ring-sky-600 focus:outline-none disabled:bg-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="upload-description"
            className="block text-sm font-medium text-slate-800"
          >
            {t('upload.descriptionLabel')} *
          </label>
          <textarea
            id="upload-description"
            required
            rows={4}
            disabled={uploading}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder={t('upload.descriptionPlaceholder')}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-slate-900 focus:ring-2 focus:ring-sky-600 focus:outline-none disabled:bg-slate-100"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="upload-language"
              className="block text-sm font-medium text-slate-800"
            >
              {t('upload.languageLabel')} *
            </label>
            <select
              id="upload-language"
              disabled={uploading}
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
              className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white ps-3 pe-3 text-sm text-slate-900 focus:border-slate-900 focus:ring-2 focus:ring-sky-600 focus:outline-none disabled:bg-slate-100"
            >
              {VIDEO_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="upload-topic"
              className="block text-sm font-medium text-slate-800"
            >
              {t('upload.topicLabel')} *
            </label>
            <select
              id="upload-topic"
              disabled={uploading}
              value={topic}
              onChange={(event) => setTopic(event.target.value as TopicId)}
              className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white ps-3 pe-3 text-sm text-slate-900 focus:border-slate-900 focus:ring-2 focus:ring-sky-600 focus:outline-none disabled:bg-slate-100"
            >
              {TOPICS.map((item) => (
                <option key={item} value={item}>
                  {t(`topics.${item}`)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="upload-license"
              className="block text-sm font-medium text-slate-800"
            >
              {t('upload.licenseLabel')} *
            </label>
            <select
              id="upload-license"
              disabled={uploading}
              value={license}
              onChange={(event) =>
                setLicense(event.target.value as VideoLicense)
              }
              className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white ps-3 pe-3 text-sm text-slate-900 focus:border-slate-900 focus:ring-2 focus:ring-sky-600 focus:outline-none disabled:bg-slate-100"
            >
              {VIDEO_LICENSES.map((lic) => (
                <option key={lic} value={lic}>
                  {lic}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
          <div>
            <label
              htmlFor="upload-main-file"
              className="block text-sm font-medium text-slate-800"
            >
              {t('upload.mainFileLabel')} *
            </label>
            <p className="mt-0.5 text-xs text-slate-600">
              {t('upload.mainFileHint')}
            </p>
            <input
              ref={mainInputRef}
              id="upload-main-file"
              type="file"
              accept="video/*"
              required
              disabled={uploading}
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                setMainFile(file);
                setValidationError(null);
              }}
              className="mt-2 block w-full text-sm text-slate-700 file:me-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-slate-900 file:ps-3 file:pe-3 file:text-xs file:font-medium file:text-white hover:file:bg-slate-800"
            />
            {mainFile && (
              <p className="mt-1.5 text-xs text-slate-700">
                {mainFile.name} · {formatBytes(mainFile.size)}
              </p>
            )}
          </div>

          <div className="border-t border-slate-200 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="upload-secondary-file"
                className="block text-sm font-medium text-slate-800"
              >
                {t('upload.secondaryFileLabel')}
              </label>
              <div className="flex items-center gap-2">
                <label
                  htmlFor="upload-secondary-quality"
                  className="text-xs font-medium text-slate-600"
                >
                  {t('upload.secondaryQualityLabel')}
                </label>
                <select
                  id="upload-secondary-quality"
                  disabled={uploading}
                  value={secondaryQuality}
                  onChange={(event) =>
                    setSecondaryQuality(
                      event.target.value as SecondaryVideoQuality,
                    )
                  }
                  className="min-h-11 rounded-lg border border-slate-300 bg-white ps-2.5 pe-2.5 text-xs font-medium text-slate-900"
                >
                  {SECONDARY_VIDEO_QUALITIES.map((q) => (
                    <option key={q} value={q}>
                      {q}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              {t('upload.secondaryFileHint')}
            </p>
            <input
              ref={secondaryInputRef}
              id="upload-secondary-file"
              type="file"
              accept="video/*"
              disabled={uploading}
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                setSecondaryFile(file);
                setValidationError(null);
              }}
              className="mt-2 block w-full text-sm text-slate-700 file:me-3 file:min-h-11 file:rounded-lg file:border file:border-slate-300 file:bg-white file:ps-3 file:pe-3 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-100"
            />
            {secondaryFile && (
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
                <span>
                  {secondaryFile.name} · {formatBytes(secondaryFile.size)} (
                  {secondaryQuality})
                </span>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => {
                    setSecondaryFile(null);
                    if (secondaryInputRef.current) {
                      secondaryInputRef.current.value = '';
                    }
                  }}
                  className="inline-flex min-h-11 items-center rounded-md ps-2 pe-2 font-medium text-rose-800 underline hover:bg-rose-50"
                >
                  {t('upload.removeFile')}
                </button>
              </div>
            )}
          </div>

          <div className="border-t border-slate-200 pt-3">
            <label
              htmlFor="upload-thumbnail"
              className="block text-sm font-medium text-slate-800"
            >
              {t('upload.thumbnailLabel')}
            </label>
            <p className="mt-0.5 text-xs text-slate-600">
              {t('upload.thumbnailHint')}
            </p>
            <input
              ref={thumbnailInputRef}
              id="upload-thumbnail"
              type="file"
              accept="image/*"
              disabled={uploading}
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                setThumbnailFile(file);
                setValidationError(null);
              }}
              className="mt-2 block w-full text-sm text-slate-700 file:me-3 file:min-h-11 file:rounded-lg file:border file:border-slate-300 file:bg-white file:ps-3 file:pe-3 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-100"
            />
            {thumbnailFile && (
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
                <span>
                  {thumbnailFile.name} · {formatBytes(thumbnailFile.size)}
                </span>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => {
                    setThumbnailFile(null);
                    if (thumbnailInputRef.current) {
                      thumbnailInputRef.current.value = '';
                    }
                  }}
                  className="inline-flex min-h-11 items-center rounded-md ps-2 pe-2 font-medium text-rose-800 underline hover:bg-rose-50"
                >
                  {t('upload.removeFile')}
                </button>
              </div>
            )}
          </div>
        </div>

        {uploading && progress && (
          <div className="space-y-1.5" aria-live="polite">
            <div className="flex items-center justify-between text-xs font-medium text-slate-700">
              <span>{t(`upload.stages.${progress.stage}`)}</span>
              <span>{progress.percent}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-slate-900 transition-all duration-150"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={uploading || !isOnline}
          className="min-h-11 w-full rounded-lg bg-slate-900 ps-4 pe-4 text-sm font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {uploading ? t('upload.submitting') : t('upload.submitButton')}
        </button>
      </form>
    </section>
  );
}
