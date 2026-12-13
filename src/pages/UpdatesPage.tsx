import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';
import { toast } from 'sonner@2.0.3';
import { formatUpdateDate } from '@/data/updates';
import { withBrand } from '@/components/BrandName';
import { PostEditor } from '@/features/updates/PostEditor';
import { useUpdates } from '@/features/updates/UpdatesProvider';
import {
  createPost,
  deletePost,
  describeSaveError,
  editorPosts,
  linkify,
  postAnchor,
  postDate,
  publishedPosts,
  splitParagraphs,
  updatePost,
  type PostInput,
  type SitePost,
} from '@/lib/siteUpdates';

const PAGE_URL = 'https://coach4improvement.co.uk/updates';

function PostBody({ body }: { body: string }) {
  return (
    <div className="c4i-post-body">
      {splitParagraphs(body).map((paragraph, index) => (
        <p key={index}>
          {linkify(paragraph).map((part, partIndex) =>
            part.kind === 'link' ? (
              <a key={partIndex} href={part.value} target="_blank" rel="noopener noreferrer">
                {part.value}
              </a>
            ) : (
              <span key={partIndex}>{withBrand(part.value)}</span>
            )
          )}
        </p>
      ))}
    </div>
  );
}

function Post({ post, canEdit, onChanged }: { post: SitePost; canEdit: boolean; onChanged: () => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const date = postDate(post);

  const save = async (input: PostInput) => {
    await updatePost(post.id, input);
    await onChanged();
    setEditing(false);
    toast.success(input.published ? 'Update saved' : 'Saved as a draft');
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await deletePost(post.id);
      await onChanged();
      toast.success('Update deleted');
    } catch (error) {
      toast.error(describeSaveError(error));
      setDeleting(false);
      setConfirmingDelete(false);
    }
  };

  return (
    <article id={postAnchor(post.id)} className={`c4i-post${post.published ? '' : ' c4i-post-draft'}`}>
      {editing ? (
        <PostEditor post={post} onSave={save} onCancel={() => setEditing(false)} />
      ) : (
        <>
          <header>
            {!post.published && <p className="c4i-draft-badge">Draft: only you can see this</p>}
            <h2>{withBrand(post.title)}</h2>
            <time className="c4i-date" dateTime={date}>
              {formatUpdateDate(date)}
            </time>
          </header>
          <PostBody body={post.body} />
          {canEdit && (
            <div className="c4i-post-actions">
              {confirmingDelete ? (
                <>
                  <span>Delete this update for good?</span>
                  <button type="button" className="c4i-button-danger" onClick={remove} disabled={deleting}>
                    {deleting ? 'Deleting…' : 'Yes, delete'}
                  </button>
                  <button
                    type="button"
                    className="c4i-button-plain"
                    onClick={() => setConfirmingDelete(false)}
                    disabled={deleting}
                  >
                    Keep it
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="c4i-button-plain" onClick={() => setEditing(true)}>
                    Edit
                  </button>
                  <button type="button" className="c4i-button-plain" onClick={() => setConfirmingDelete(true)}>
                    Delete
                  </button>
                </>
              )}
            </div>
          )}
        </>
      )}
    </article>
  );
}

export default function UpdatesPage() {
  const { posts, loading, isEditor, reload } = useUpdates();
  const { hash } = useLocation();
  const visible = isEditor ? editorPosts(posts) : publishedPosts(posts);

  // Cards on the home page link straight to one post.
  useEffect(() => {
    if (loading) return;
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    if (target) target.scrollIntoView({ block: 'start' });
    else window.scrollTo({ top: 0 });
  }, [hash, loading]);

  const add = async (input: PostInput) => {
    await createPost(input);
    await reload();
    toast.success(input.published ? 'Update posted' : 'Saved as a draft');
  };

  return (
    <div className="c4i-updates-page">
      <Helmet>
        <title>Latest Updates | Coach4Improvement</title>
        <meta
          name="description"
          content="The latest news and information from Coach4Improvement for nursing homes and domiciliary care providers."
        />
        <link rel="canonical" href={PAGE_URL} />
      </Helmet>

      <header className="c4i-updates-header">
        <h1>Latest Updates</h1>
        <p>{withBrand('News and information from Coach4Improvement.')}</p>
      </header>

      {isEditor && (
        <section className="c4i-editor-panel" aria-labelledby="new-update-heading">
          <h2 id="new-update-heading">Post an update</h2>
          <p className="c4i-form-hint">Only you can see this box. Visitors see the updates below it.</p>
          <PostEditor onSave={add} />
        </section>
      )}

      {loading ? (
        <p className="c4i-updates-empty">Loading updates…</p>
      ) : visible.length === 0 ? (
        <p className="c4i-updates-empty">No updates yet. Please check back soon.</p>
      ) : (
        <div className="c4i-post-list">
          {visible.map((post) => (
            <Post key={post.id} post={post} canEdit={isEditor} onChanged={reload} />
          ))}
        </div>
      )}
    </div>
  );
}
