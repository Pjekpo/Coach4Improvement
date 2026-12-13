import { useId, useState } from 'react';
import { toast } from 'sonner@2.0.3';
import {
  POST_BODY_MAX,
  POST_TITLE_MAX,
  describeSaveError,
  validatePost,
  type PostInput,
  type SitePost,
} from '@/lib/siteUpdates';

type Props = {
  /** The post being edited. Leave out for a new post. */
  post?: SitePost;
  onSave: (input: PostInput) => Promise<void>;
  onCancel?: () => void;
};

/** Title, text and a "show on the website" switch. Used for new posts and for editing. */
export function PostEditor({ post, onSave, onCancel }: Props) {
  const id = useId();
  const [title, setTitle] = useState(post?.title ?? '');
  const [body, setBody] = useState(post?.body ?? '');
  const [published, setPublished] = useState(post?.published ?? true);
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const problem = validatePost({ title, body });
    if (problem) {
      toast.error(problem);
      return;
    }
    setSaving(true);
    try {
      await onSave({ title, body, published });
      if (!post) {
        setTitle('');
        setBody('');
        setPublished(true);
      }
    } catch (error) {
      toast.error(describeSaveError(error));
    } finally {
      setSaving(false);
    }
  };

  const saveLabel = post ? 'Save changes' : published ? 'Post update' : 'Save draft';

  return (
    <form className="c4i-post-form" onSubmit={submit} noValidate>
      <div className="c4i-field">
        <label htmlFor={`${id}-title`}>Title</label>
        <input
          id={`${id}-title`}
          type="text"
          value={title}
          maxLength={POST_TITLE_MAX}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="For example: New CQC guidance on medicines"
        />
      </div>
      <div className="c4i-field">
        <label htmlFor={`${id}-body`}>Update</label>
        <textarea
          id={`${id}-body`}
          value={body}
          rows={7}
          maxLength={POST_BODY_MAX}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Write the update here. Leave a blank line between paragraphs. Web links become clickable."
        />
      </div>
      <label className="c4i-check">
        <input type="checkbox" checked={published} onChange={(event) => setPublished(event.target.checked)} />
        <span>Show on the website{post ? '' : ' now'}</span>
      </label>
      {!published && <p className="c4i-form-hint">Saved as a draft. Only you can see it until you tick the box.</p>}
      <div className="c4i-form-actions">
        <button type="submit" className="c4i-button" disabled={saving}>
          {saving ? 'Saving…' : saveLabel}
        </button>
        {onCancel && (
          <button type="button" className="c4i-button-plain" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
