"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { OptimizedImage } from "@/components/OptimizedImage";
import { OwnerShell, type OwnerShellContext } from "@/components/OwnerShell";
import {
  cleanupOwnerMedia,
  createOwnerCategory,
  deleteOwnerCategory,
  getOwnerCategories,
  updateOwnerCategory,
  type CategoryRecord,
} from "@/lib/api";
import {
  uploadFilesToImageKitWithProgress,
  validateImageFile,
} from "@/lib/imageUpload";

function CategoriesContent({ account, getIdToken }: OwnerShellContext) {
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Create state
  const isSubmittingRef = useRef(false);
  const createFileInputRef = useRef<HTMLInputElement | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newFile, setNewFile] = useState<File | null>(null);
  const [newPreviewUrl, setNewPreviewUrl] = useState<string | null>(null);
  const [savingCreate, setSavingCreate] = useState(false);
  const [uploadStatusText, setUploadStatusText] = useState<string | null>(null);
  const [uploadPercent, setUploadPercent] = useState<number>(0);

  // Edit state
  const editFileInputRef = useRef<HTMLInputElement | null>(null);
  const [editingCategory, setEditingCategory] = useState<CategoryRecord | null>(
    null
  );
  const [editName, setEditName] = useState("");
  const [editFile, setEditFile] = useState<File | null>(null);
  const [editPreviewUrl, setEditPreviewUrl] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete confirmation state
  const [deletingCategory, setDeletingCategory] =
    useState<CategoryRecord | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    let active = true;
    getIdToken()
      .then((token) => getOwnerCategories(token))
      .then((data) => {
        if (active) {
          setCategories(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load categories."
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [getIdToken]);

  useEffect(() => {
    return () => {
      if (newPreviewUrl) URL.revokeObjectURL(newPreviewUrl);
    };
  }, [newPreviewUrl]);

  useEffect(() => {
    return () => {
      if (editPreviewUrl) URL.revokeObjectURL(editPreviewUrl);
    };
  }, [editPreviewUrl]);

  const showSuccess = (msg: string) => {
    setSuccessMessage(msg);
    window.setTimeout(() => setSuccessMessage(null), 3500);
  };

  const resetCreateForm = () => {
    setNewName("");
    setNewFile(null);
    setNewPreviewUrl(null);
    setCreateOpen(false);
  };

  const resetEditForm = () => {
    setEditingCategory(null);
    setEditName("");
    setEditFile(null);
    setEditPreviewUrl(null);
  };

  const handleSelectFile = (
    e: ChangeEvent<HTMLInputElement>,
    mode: "create" | "edit"
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const validationError = validateImageFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    const objectUrl = URL.createObjectURL(file);
    if (mode === "create") {
      setNewFile(file);
      setNewPreviewUrl(objectUrl);
    } else {
      setEditFile(file);
      setEditPreviewUrl(objectUrl);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current) return;
    setError(null);

    const trimmed = newName.trim();
    if (trimmed.length < 2) {
      setError("Category name must be at least 2 characters.");
      return;
    }

    if (!newFile) {
      setError("Please select a category image.");
      return;
    }

    isSubmittingRef.current = true;
    setSavingCreate(true);
    setUploadPercent(0);
    setUploadStatusText("Uploading category image...");
    try {
      const token = await getIdToken();
      const uploaded = await uploadFilesToImageKitWithProgress(
        token,
        [newFile],
        `/gid-gold/shops/${account.shop.id}/categories`,
        ({ percent }) => {
          setUploadPercent(percent);
          setUploadStatusText(`Uploading category image... ${percent}%`);
        }
      );

      setUploadStatusText("Saving category...");
      try {
        const created = await createOwnerCategory(token, {
          name: trimmed,
          imageUrl: uploaded.urls[0],
        });
        setCategories((prev) => [created, ...prev]);
        resetCreateForm();
        showSuccess(`Category "${created.name}" created.`);
      } catch (dbErr) {
        await cleanupOwnerMedia(token, uploaded.fileIds);
        throw dbErr;
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create category."
      );
    } finally {
      isSubmittingRef.current = false;
      setSavingCreate(false);
      setUploadStatusText(null);
      setUploadPercent(0);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory || isSubmittingRef.current) return;
    setError(null);

    const trimmed = editName.trim();
    if (trimmed.length < 2) {
      setError("Category name must be at least 2 characters.");
      return;
    }

    if (!editingCategory.image_url && !editFile) {
      setError("Please select a category image.");
      return;
    }

    isSubmittingRef.current = true;
    setSavingEdit(true);
    setUploadPercent(0);
    try {
      const token = await getIdToken();
      let imageUrl: string | undefined;
      let uploadedFileIds: string[] = [];

      if (editFile) {
        setUploadStatusText("Uploading category image...");
        const uploaded = await uploadFilesToImageKitWithProgress(
          token,
          [editFile],
          `/gid-gold/shops/${account.shop.id}/categories`,
          ({ percent }) => {
            setUploadPercent(percent);
            setUploadStatusText(`Uploading category image... ${percent}%`);
          }
        );
        imageUrl = uploaded.urls[0];
        uploadedFileIds = uploaded.fileIds;
      }

      setUploadStatusText("Saving changes...");
      try {
        const updated = await updateOwnerCategory(token, editingCategory.id, {
          name: trimmed,
          ...(imageUrl ? { imageUrl } : {}),
        });
        setCategories((prev) =>
          prev.map((c) => (c.id === updated.id ? updated : c))
        );
        resetEditForm();
        showSuccess(`Category updated to "${updated.name}".`);
      } catch (dbErr) {
        if (uploadedFileIds.length > 0) {
          await cleanupOwnerMedia(token, uploadedFileIds);
        }
        throw dbErr;
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update category."
      );
    } finally {
      isSubmittingRef.current = false;
      setSavingEdit(false);
      setUploadStatusText(null);
      setUploadPercent(0);
    }
  };

  const handleDelete = async () => {
    if (!deletingCategory) return;
    setError(null);
    setConfirmingDelete(true);
    try {
      const token = await getIdToken();
      await deleteOwnerCategory(token, deletingCategory.id);
      const removedName = deletingCategory.name;
      setCategories((prev) => prev.filter((c) => c.id !== deletingCategory.id));
      setDeletingCategory(null);
      showSuccess(`Category "${removedName}" deleted.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete category."
      );
      setDeletingCategory(null);
    } finally {
      setConfirmingDelete(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/owner"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f3cf74] transition hover:text-white sm:text-sm"
          >
            <span aria-hidden="true">&larr;</span>
            <span>Back to Dashboard</span>
          </Link>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-wide sm:text-3xl gold-gradient-text">
            Categories
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            setError(null);
            setCreateOpen((prev) => !prev);
          }}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[linear-gradient(180deg,#f2cd74_0%,#d7a23b_100%)] px-4 py-2.5 text-sm font-bold text-[#2b0407] shadow-[0_6px_16px_rgba(0,0,0,0.35)] transition hover:brightness-105"
        >
          <span className="text-base leading-none">+</span>
          <span>Create Category</span>
        </button>
      </div>

      {/* Status Alerts */}
      {successMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-400/40 bg-emerald-950/60 px-4 py-3 text-sm font-medium text-emerald-100"
        >
          {successMessage}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-400/40 bg-red-950/60 px-4 py-3 text-sm font-medium text-red-100"
        >
          <span>{error}</span>
          {!createOpen && !editingCategory && (
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setError(null);
                getIdToken()
                  .then((token) => getOwnerCategories(token))
                  .then((data) => setCategories(data))
                  .catch((err) =>
                    setError(
                      err instanceof Error
                        ? err.message
                        : "Failed to load categories."
                    )
                  )
                  .finally(() => setLoading(false));
              }}
              className="cursor-pointer rounded-lg border border-red-300/40 bg-red-900/60 px-3 py-1 text-xs font-bold text-white hover:bg-red-800/70"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Create Category Form (Name + Image) */}
      {createOpen && (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="space-y-4 rounded-2xl border border-[#e0ac43]/40 bg-[#1b0104]/85 p-5 shadow-xl sm:p-6"
        >
          <h2 className="text-base font-bold text-[#f9e1a0]">New Category</h2>

          <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
            <div>
              <label
                htmlFor="new-category-name"
                className="block text-xs font-semibold uppercase tracking-wider text-stone-300"
              >
                Category Name <span className="text-[#f2c864]">*</span>
              </label>
              <input
                id="new-category-name"
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Rings, Chains, Bangles, Earrings"
                maxLength={60}
                disabled={savingCreate}
                autoFocus
                className="mt-2 w-full rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-sm text-white placeholder-stone-400 outline-none focus:border-[#eab949]"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-stone-300">
                Category Image <span className="text-[#f2c864]">*</span>
              </span>
              <input
                ref={createFileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => handleSelectFile(e, "create")}
                className="hidden"
              />
              <div className="mt-2 flex items-center gap-3">
                {newPreviewUrl && (
                  <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-[#e0ac43]/60">
                    <Image
                      src={newPreviewUrl}
                      alt="Category preview"
                      fill
                      unoptimized
                      sizes="44px"
                      className="object-cover"
                    />
                  </div>
                )}
                <button
                  type="button"
                  disabled={savingCreate}
                  onClick={() => createFileInputRef.current?.click()}
                  className="cursor-pointer rounded-xl border border-[#e0ac43]/50 bg-[#2a0408] px-4 py-2.5 text-xs font-semibold text-[#f9e1a0] transition hover:border-[#f4cd71] hover:text-white disabled:opacity-60"
                >
                  {newFile ? "Change Image" : "Upload Image"}
                </button>
              </div>
            </div>
          </div>

          {savingCreate && uploadStatusText && (
            <div className="space-y-1.5 rounded-xl border border-[#e0ac43]/30 bg-[#2a0408]/80 px-4 py-2.5">
              <p className="text-xs font-medium text-[#f9e1a0]">
                {uploadStatusText}
              </p>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-[#eab949] transition-all duration-150"
                  style={{ width: `${uploadPercent || 15}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={savingCreate}
              onClick={resetCreateForm}
              className="cursor-pointer rounded-xl border border-white/15 px-4 py-2 text-sm font-medium text-stone-300 transition hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingCreate}
              className="cursor-pointer rounded-xl bg-[#eab949] px-5 py-2 text-sm font-bold text-[#2b0407] transition hover:brightness-105 disabled:opacity-60"
            >
              {savingCreate ? "Saving..." : "Save Category"}
            </button>
          </div>
        </form>
      )}

      {/* Loading */}
      {loading && (
        <div className="rounded-2xl border border-[#e0ac43]/25 bg-[#1b0104]/70 p-8 text-center text-sm text-[#f6dd9c]">
          Loading categories...
        </div>
      )}

      {/* Empty State */}
      {!loading && categories.length === 0 && (
        <div className="ivory-card rounded-2xl px-6 py-12 text-center">
          <h2 className="text-lg font-bold text-[#43060b]">
            No categories yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#6d4540]">
            Create your first jewellery category (like Rings, Chains, Bangles,
            or Earrings) with an image to organize your showroom.
          </p>
        </div>
      )}

      {/* Categories List */}
      {!loading && categories.length > 0 && (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {categories.map((cat) => (
            <article
              key={cat.id}
              className="ivory-card flex items-center justify-between gap-4 rounded-2xl px-4 py-3.5 sm:px-5"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#d4a13e]/70 bg-[#2a0408]/10">
                  {cat.image_url ? (
                    <OptimizedImage
                      src={cat.image_url}
                      alt={cat.name}
                      preset="category"
                      version={cat.updated_at}
                      fill
                      sizes="56px"
                      className="object-cover"
                    />
                  ) : (
                    <span className="text-[10px] font-semibold text-[#7d5248]">
                      No img
                    </span>
                  )}
                </div>

                <div className="min-w-0">
                  <h2 className="truncate text-base font-bold text-[#43060b] sm:text-lg">
                    {cat.name}
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-[#754d46]">
                    {cat.item_count} {cat.item_count === 1 ? "item" : "items"}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setEditingCategory(cat);
                    setEditName(cat.name);
                    setEditFile(null);
                    setEditPreviewUrl(null);
                  }}
                  className="cursor-pointer rounded-lg border border-[#b67b16]/45 bg-[#fffdf7] px-3 py-1.5 text-xs font-semibold text-[#5a1414] transition hover:border-[#b67b16] hover:bg-[#faecc8]"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setDeletingCategory(cat);
                  }}
                  className="cursor-pointer rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800 transition hover:bg-red-100"
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Edit Modal */}
      {editingCategory && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-category-title"
        >
          <form
            onSubmit={(e) => void handleUpdate(e)}
            className="w-full max-w-md space-y-4 rounded-2xl border border-[#e0ac43]/40 bg-[#1c0205] p-6 text-white shadow-2xl"
          >
            <h2
              id="edit-category-title"
              className="font-display text-xl font-bold text-[#f6dc9b]"
            >
              Edit Category
            </h2>

            <div>
              <label
                htmlFor="edit-category-input"
                className="block text-xs font-semibold uppercase tracking-wider text-stone-300"
              >
                Category Name
              </label>
              <input
                id="edit-category-input"
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                maxLength={60}
                disabled={savingEdit}
                autoFocus
                className="mt-2 w-full rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-sm text-white outline-none focus:border-[#eab949]"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-stone-300">
                Category Image
              </span>
              <input
                ref={editFileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => handleSelectFile(e, "edit")}
                className="hidden"
              />
              <div className="mt-2 flex items-center gap-3.5">
                <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#e0ac43]/50 bg-[#2a0408]">
                  {editPreviewUrl ? (
                    <Image
                      src={editPreviewUrl}
                      alt="Updated category preview"
                      fill
                      unoptimized
                      sizes="64px"
                      className="object-cover"
                    />
                  ) : editingCategory.image_url ? (
                    <OptimizedImage
                      src={editingCategory.image_url}
                      alt={editingCategory.name}
                      preset="category"
                      version={editingCategory.updated_at}
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  ) : (
                    <span className="text-[10px] text-stone-400">No img</span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => editFileInputRef.current?.click()}
                  className="cursor-pointer rounded-xl border border-[#e0ac43]/50 bg-[#2a0408] px-4 py-2 text-xs font-semibold text-[#f9e1a0] hover:border-[#f4cd71] hover:text-white disabled:opacity-60"
                >
                  {editFile || editingCategory.image_url
                    ? "Change Image"
                    : "Upload Image"}
                </button>
              </div>
            </div>

            {savingEdit && uploadStatusText && (
              <div className="space-y-1.5 rounded-xl border border-[#e0ac43]/30 bg-[#2a0408]/80 px-4 py-2.5">
                <p className="text-xs font-medium text-[#f9e1a0]">
                  {uploadStatusText}
                </p>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-[#eab949] transition-all duration-150"
                    style={{ width: `${uploadPercent || 15}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={savingEdit}
                onClick={resetEditForm}
                className="cursor-pointer rounded-xl border border-white/15 px-4 py-2 text-sm font-medium text-stone-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="cursor-pointer rounded-xl bg-[#eab949] px-5 py-2 text-sm font-bold text-[#2b0407] hover:brightness-105 disabled:opacity-60"
              >
                {savingEdit ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingCategory && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-category-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#e0ac43]/40 bg-[#1c0205] p-6 text-white shadow-2xl">
            <h2
              id="delete-category-title"
              className="font-display text-xl font-bold text-[#f6dc9b]"
            >
              Delete Category
            </h2>

            {deletingCategory.item_count > 0 ? (
              <p className="mt-3 text-sm leading-relaxed text-amber-200">
                <strong>&ldquo;{deletingCategory.name}&rdquo;</strong> currently
                contains <strong>{deletingCategory.item_count}</strong>{" "}
                {deletingCategory.item_count === 1 ? "item" : "items"}. Please
                move or delete those items before deleting this category.
              </p>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-stone-300">
                Are you sure you want to delete{" "}
                <strong className="text-white">
                  &ldquo;{deletingCategory.name}&rdquo;
                </strong>
                ? This action cannot be undone.
              </p>
            )}

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={confirmingDelete}
                onClick={() => setDeletingCategory(null)}
                className="cursor-pointer rounded-xl border border-white/15 px-4 py-2 text-sm font-medium text-stone-300 hover:text-white"
              >
                {deletingCategory.item_count > 0 ? "Close" : "Cancel"}
              </button>

              {deletingCategory.item_count === 0 && (
                <button
                  type="button"
                  disabled={confirmingDelete}
                  onClick={() => void handleDelete()}
                  className="cursor-pointer rounded-xl bg-red-600 px-5 py-2 text-sm font-bold text-white transition hover:bg-red-500 disabled:opacity-60"
                >
                  {confirmingDelete ? "Deleting..." : "Confirm Delete"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function OwnerCategoriesPage() {
  return <OwnerShell>{(ctx) => <CategoriesContent {...ctx} />}</OwnerShell>;
}
