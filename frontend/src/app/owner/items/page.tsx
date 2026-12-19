"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { OptimizedImage } from "@/components/OptimizedImage";
import { OwnerShell, type OwnerShellContext } from "@/components/OwnerShell";
import {
  cleanupOwnerMedia,
  createOwnerItem,
  deleteOwnerItem,
  getOwnerCategories,
  getOwnerItems,
  updateOwnerItem,
  type CategoryRecord,
  type ItemRecord,
} from "@/lib/api";
import {
  uploadFilesToImageKitWithProgress,
  validateImageFile,
} from "@/lib/imageUpload";

interface DraftImageSlot {
  id: string;
  previewUrl: string;
  file?: File;
  remoteUrl?: string;
}

const MAX_ITEM_IMAGES = 3;

function ItemCard({
  item,
  onEdit,
  onDelete,
}: {
  item: ItemRecord;
  onEdit: (item: ItemRecord) => void;
  onDelete: (item: ItemRecord) => void;
}) {
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const currentSrc = item.images[activeImageIndex] ?? item.images[0];

  return (
    <article className="ivory-card flex flex-col overflow-hidden rounded-2xl">
      <div className="relative h-52 w-full bg-[#2a0408]/10">
        {currentSrc ? (
          <OptimizedImage
            src={currentSrc}
            alt={item.title}
            preset="listing"
            version={item.updated_at}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs font-semibold text-[#7d5248]">
            No image
          </div>
        )}

        {item.images.length > 1 && (
          <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 backdrop-blur-xs">
            {item.images.map((imgUrl, idx) => (
              <button
                key={`${item.id}-${imgUrl}-${idx}`}
                type="button"
                onClick={() => setActiveImageIndex(idx)}
                aria-label={`View image ${idx + 1}`}
                className={`h-2 w-2 cursor-pointer rounded-full transition ${
                  idx === activeImageIndex
                    ? "bg-[#f6cf6e] scale-110"
                    : "bg-white/50 hover:bg-white/80"
                }`}
              />
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="inline-block rounded-full bg-[#5a1414]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#5a1414]">
              {item.category_name}
            </span>
            {item.images.length > 1 && (
              <span className="text-[11px] font-semibold text-[#754d46]">
                {item.images.length} photos
              </span>
            )}
          </div>
          <h2 className="mt-2 text-base font-bold text-[#43060b]">
            {item.title}
          </h2>
          {item.description && (
            <p className="mt-1 line-clamp-2 text-xs text-[#6d4540]">
              {item.description}
            </p>
          )}
        </div>

        <div className="mt-4 flex items-center justify-end gap-2 border-t border-[#d4a13e]/35 pt-3">
          <button
            type="button"
            onClick={() => onEdit(item)}
            className="cursor-pointer rounded-lg border border-[#b67b16]/45 bg-[#fffdf7] px-3 py-1.5 text-xs font-semibold text-[#5a1414] hover:bg-[#faecc8]"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => onDelete(item)}
            className="cursor-pointer rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
          >
            Delete
          </button>
        </div>
      </div>
    </article>
  );
}

function ItemsContent({ account, getIdToken }: OwnerShellContext) {
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [items, setItems] = useState<ItemRecord[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Add / Edit shared modal state
  const isSubmittingRef = useRef(false);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const [formMode, setFormMode] = useState<"add" | "edit" | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemTitle, setItemTitle] = useState("");
  const [itemCategoryId, setItemCategoryId] = useState("");
  const [itemDescription, setItemDescription] = useState("");
  const [imageSlots, setImageSlots] = useState<DraftImageSlot[]>([]);
  const [savingForm, setSavingForm] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [uploadStatusText, setUploadStatusText] = useState<string | null>(null);

  // Delete confirmation modal
  const [deletingItem, setDeletingItem] = useState<ItemRecord | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  // Fetch all owner categories and items once on mount; filter locally for instant switching
  useEffect(() => {
    let active = true;
    getIdToken()
      .then((token) =>
        Promise.all([getOwnerCategories(token), getOwnerItems(token)])
      )
      .then(([cats, fetchedItems]) => {
        if (active) {
          setCategories(cats);
          setItems(fetchedItems);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load items.");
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

  const filteredItems =
    selectedCategory === "all"
      ? items
      : items.filter((item) => item.category_id === selectedCategory);

  const adjustCategoryItemCount = (
    categoryId: string,
    delta: number
  ) => {
    if (!delta) return;
    setCategories((prev) =>
      prev.map((cat) =>
        cat.id === categoryId
          ? { ...cat, item_count: Math.max(0, cat.item_count + delta) }
          : cat
      )
    );
  };

  const showSuccess = (msg: string) => {
    setSuccessMessage(msg);
    window.setTimeout(() => setSuccessMessage(null), 3500);
  };

  const releaseLocalSlots = (slots: DraftImageSlot[]) => {
    for (const slot of slots) {
      if (slot.file) {
        URL.revokeObjectURL(slot.previewUrl);
      }
    }
  };

  const closeFormModal = () => {
    releaseLocalSlots(imageSlots);
    setFormMode(null);
    setEditingItemId(null);
    setItemTitle("");
    setItemCategoryId("");
    setItemDescription("");
    setImageSlots([]);
  };

  const openAddModal = () => {
    setError(null);
    setFormMode("add");
    setEditingItemId(null);
    setItemTitle("");
    setItemCategoryId(
      selectedCategory !== "all"
        ? selectedCategory
        : categories[0]?.id ?? ""
    );
    setItemDescription("");
    setImageSlots([]);
  };

  const openEditModal = (item: ItemRecord) => {
    setError(null);
    setFormMode("edit");
    setEditingItemId(item.id);
    setItemTitle(item.title);
    setItemCategoryId(item.category_id);
    setItemDescription(item.description ?? "");
    setImageSlots(
      item.images.slice(0, MAX_ITEM_IMAGES).map((url, idx) => ({
        id: `existing-${idx}-${url}`,
        previewUrl: url,
        remoteUrl: url,
      }))
    );
  };

  const handleFilesSelected = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    const remaining = MAX_ITEM_IMAGES - imageSlots.length;
    if (remaining <= 0) {
      setError(`You can upload a maximum of ${MAX_ITEM_IMAGES} images.`);
      return;
    }

    const accepted: DraftImageSlot[] = [];
    for (const file of files.slice(0, remaining)) {
      const validationError = validateImageFile(file);
      if (validationError) {
        setError(validationError);
        return;
      }
      accepted.push({
        id: `local-${Date.now()}-${Math.random()}`,
        previewUrl: URL.createObjectURL(file),
        file,
      });
    }

    if (files.length > remaining) {
      setError(
        `Only ${MAX_ITEM_IMAGES} images allowed per item. Extra files were skipped.`
      );
    } else {
      setError(null);
    }

    setImageSlots((prev) => [...prev, ...accepted]);
  };

  const handleRemoveImageSlot = (slotId: string) => {
    setImageSlots((prev) => {
      const target = prev.find((s) => s.id === slotId);
      if (target?.file) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((s) => s.id !== slotId);
    });
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current) return;
    setError(null);

    if (!itemCategoryId) {
      setError("Please select a category.");
      return;
    }

    if (itemTitle.trim().length < 2) {
      setError("Item name must be at least 2 characters.");
      return;
    }

    if (imageSlots.length < 1 || imageSlots.length > MAX_ITEM_IMAGES) {
      setError(`Please upload 1 to ${MAX_ITEM_IMAGES} item images.`);
      return;
    }

    isSubmittingRef.current = true;
    setSavingForm(true);
    setUploadPercent(0);

    try {
      const token = await getIdToken();

      const filesToUpload = imageSlots
        .map((s) => s.file)
        .filter((f): f is File => Boolean(f));

      let uploadedUrls: string[] = [];
      let uploadedFileIds: string[] = [];

      if (filesToUpload.length > 0) {
        setUploadStatusText(
          `Uploading ${filesToUpload.length} photo${
            filesToUpload.length === 1 ? "" : "s"
          }...`
        );
        const batch = await uploadFilesToImageKitWithProgress(
          token,
          filesToUpload,
          `/gid-gold/shops/${account.shop.id}/items`,
          ({ percent, completedFiles, totalFiles }) => {
            setUploadPercent(percent);
            setUploadStatusText(
              `Uploading photos (${completedFiles}/${totalFiles})... ${percent}%`
            );
          }
        );
        uploadedUrls = batch.urls;
        uploadedFileIds = batch.fileIds;
      }

      let uploadIdx = 0;
      const finalImages = imageSlots.map((slot) => {
        if (slot.remoteUrl) return slot.remoteUrl;
        const url = uploadedUrls[uploadIdx];
        uploadIdx += 1;
        return url;
      });

      setUploadStatusText(
        formMode === "add" ? "Saving item..." : "Saving changes..."
      );

      try {
        if (formMode === "add") {
          const created = await createOwnerItem(token, {
            categoryId: itemCategoryId,
            title: itemTitle.trim(),
            description: itemDescription.trim() || null,
            images: finalImages,
          });
          setItems((prev) => [created, ...prev]);
          adjustCategoryItemCount(created.category_id, 1);
          closeFormModal();
          showSuccess(`Added "${created.title}".`);
        } else if (formMode === "edit" && editingItemId) {
          const previousItem = items.find((i) => i.id === editingItemId);
          const updated = await updateOwnerItem(token, editingItemId, {
            categoryId: itemCategoryId,
            title: itemTitle.trim(),
            description: itemDescription.trim() || null,
            images: finalImages,
          });
          setItems((prev) =>
            prev.map((item) => (item.id === updated.id ? updated : item))
          );
          if (previousItem && previousItem.category_id !== updated.category_id) {
            adjustCategoryItemCount(previousItem.category_id, -1);
            adjustCategoryItemCount(updated.category_id, 1);
          }
          closeFormModal();
          showSuccess(`Updated "${updated.title}".`);
        }
      } catch (dbErr) {
        if (uploadedFileIds.length > 0) {
          await cleanupOwnerMedia(token, uploadedFileIds);
        }
        throw dbErr;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save item.");
    } finally {
      isSubmittingRef.current = false;
      setSavingForm(false);
      setUploadStatusText(null);
      setUploadPercent(0);
    }
  };

  const handleDelete = async () => {
    if (!deletingItem || isSubmittingRef.current) return;
    setError(null);
    isSubmittingRef.current = true;
    setConfirmingDelete(true);
    try {
      const token = await getIdToken();
      await deleteOwnerItem(token, deletingItem.id);
      const removedTitle = deletingItem.title;
      const removedCategoryId = deletingItem.category_id;
      setItems((prev) => prev.filter((i) => i.id !== deletingItem.id));
      adjustCategoryItemCount(removedCategoryId, -1);
      setDeletingItem(null);
      showSuccess(`Deleted "${removedTitle}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete item.");
      setDeletingItem(null);
    } finally {
      isSubmittingRef.current = false;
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
            Items
          </h1>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[linear-gradient(180deg,#f2cd74_0%,#d7a23b_100%)] px-4 py-2.5 text-sm font-bold text-[#2b0407] shadow-[0_6px_16px_rgba(0,0,0,0.35)] transition hover:brightness-105"
        >
          <span className="text-base leading-none">+</span>
          <span>Add Item</span>
        </button>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e0ac43]/25 bg-[#1b0104]/70 px-4 py-3">
        <label
          htmlFor="category-filter"
          className="text-xs font-semibold uppercase tracking-wider text-[#f3cf74]"
        >
          Filter by Category
        </label>
        <select
          id="category-filter"
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="rounded-xl border border-[#e0ac43]/40 bg-[#2a0408] px-3.5 py-2 text-sm text-[#fdf2d6] outline-none focus:border-[#f4cd71]"
        >
          <option value="all">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name} ({cat.item_count})
            </option>
          ))}
        </select>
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
          className="rounded-xl border border-red-400/40 bg-red-950/60 px-4 py-3 text-sm font-medium text-red-100"
        >
          {error}
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="rounded-2xl border border-[#e0ac43]/25 bg-[#1b0104]/70 p-8 text-center text-sm text-[#f6dd9c]">
          Loading items...
        </div>
      )}

      {/* Empty States */}
      {!loading && filteredItems.length === 0 && (
        <div className="ivory-card rounded-2xl px-6 py-12 text-center">
          <h2 className="text-lg font-bold text-[#43060b]">
            {selectedCategory === "all"
              ? "No jewellery items yet"
              : "No items in this category"}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#6d4540]">
            {selectedCategory === "all"
              ? "Click Add Item to showcase your latest jewellery designs with up to 3 photos."
              : "Try selecting another category or view all items."}
          </p>
          {selectedCategory !== "all" && (
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className="mt-4 cursor-pointer rounded-xl border border-[#b67b16] bg-[#fffdf7] px-4 py-2 text-xs font-bold text-[#5a1414] hover:bg-[#faecc8]"
            >
              Show All Items
            </button>
          )}
        </div>
      )}

      {/* Items Grid (latest first) */}
      {!loading && filteredItems.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              onEdit={openEditModal}
              onDelete={(target) => {
                setError(null);
                setDeletingItem(target);
              }}
            />
          ))}
        </div>
      )}

      {/* Add / Edit Item Modal */}
      {formMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="item-form-title"
        >
          <form
            onSubmit={(e) => void handleSaveItem(e)}
            className="my-auto w-full max-w-lg space-y-4 rounded-2xl border border-[#e0ac43]/40 bg-[#1c0205] p-6 text-white shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2
                id="item-form-title"
                className="font-display text-xl font-bold text-[#f6dc9b]"
              >
                {formMode === "add" ? "Add Jewellery Item" : "Edit Item"}
              </h2>
              <button
                type="button"
                disabled={savingForm}
                onClick={closeFormModal}
                aria-label="Close modal"
                className="cursor-pointer text-sm text-stone-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            {categories.length === 0 ? (
              <div className="rounded-xl border border-amber-400/35 bg-amber-950/50 p-4 text-sm text-amber-100">
                <p>
                  You need at least one category before adding items.
                </p>
                <Link
                  href="/owner/categories"
                  className="mt-3 inline-block rounded-lg bg-[#eab949] px-4 py-2 text-xs font-bold text-[#2b0407]"
                >
                  Create a Category First
                </Link>
              </div>
            ) : (
              <>
                {/* Item Images (up to 3) */}
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-stone-300">
                      Item Images (up to {MAX_ITEM_IMAGES}){" "}
                      <span className="text-[#f2c864]">*</span>
                    </span>
                    <span className="text-xs text-stone-400">
                      {imageSlots.length} / {MAX_ITEM_IMAGES}
                    </span>
                  </div>

                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={handleFilesSelected}
                    className="hidden"
                  />

                  <div className="mt-2 grid grid-cols-3 gap-3">
                    {imageSlots.map((slot, idx) => (
                      <div
                        key={slot.id}
                        className="relative aspect-square overflow-hidden rounded-xl border border-[#e0ac43]/50 bg-[#2a0408]"
                      >
                        <Image
                          src={slot.previewUrl}
                          alt={`Item photo ${idx + 1}`}
                          fill
                          unoptimized={Boolean(slot.file)}
                          sizes="140px"
                          className="object-cover"
                        />
                        <button
                          type="button"
                          disabled={savingForm}
                          onClick={() => handleRemoveImageSlot(slot.id)}
                          aria-label={`Remove image ${idx + 1}`}
                          className="absolute right-1.5 top-1.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-black/75 text-xs font-bold text-white hover:bg-red-600"
                        >
                          ✕
                        </button>
                      </div>
                    ))}

                    {imageSlots.length < MAX_ITEM_IMAGES && (
                      <button
                        type="button"
                        disabled={savingForm}
                        onClick={() => imageInputRef.current?.click()}
                        className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[#e0ac43]/55 bg-white/[0.03] p-2 text-center text-xs font-semibold text-[#f3cf74] transition hover:border-[#f6dc9b] hover:bg-white/[0.06]"
                      >
                        <span className="text-lg leading-none">+</span>
                        <span>Add Photo</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Item Name */}
                <div>
                  <label
                    htmlFor="item-name-input"
                    className="block text-xs font-semibold uppercase tracking-wider text-stone-300"
                  >
                    Item Name <span className="text-[#f2c864]">*</span>
                  </label>
                  <input
                    id="item-name-input"
                    type="text"
                    value={itemTitle}
                    onChange={(e) => setItemTitle(e.target.value)}
                    placeholder="e.g. Antique Lakshmi Haram"
                    maxLength={120}
                    disabled={savingForm}
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-sm text-white placeholder-stone-400 outline-none focus:border-[#eab949]"
                  />
                </div>

                {/* Category Select */}
                <div>
                  <label
                    htmlFor="item-category-select"
                    className="block text-xs font-semibold uppercase tracking-wider text-stone-300"
                  >
                    Category <span className="text-[#f2c864]">*</span>
                  </label>
                  <select
                    id="item-category-select"
                    value={itemCategoryId}
                    onChange={(e) => setItemCategoryId(e.target.value)}
                    disabled={savingForm}
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#2a0408] px-4 py-2.5 text-sm text-white outline-none focus:border-[#eab949]"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Description */}
                <div>
                  <label
                    htmlFor="item-description-input"
                    className="block text-xs font-semibold uppercase tracking-wider text-stone-300"
                  >
                    Description
                  </label>
                  <textarea
                    id="item-description-input"
                    rows={3}
                    value={itemDescription}
                    onChange={(e) => setItemDescription(e.target.value)}
                    placeholder="Optional details like purity, design style, or approx weight"
                    disabled={savingForm}
                    className="mt-1.5 w-full resize-none rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-sm text-white placeholder-stone-400 outline-none focus:border-[#eab949]"
                  />
                </div>

                {savingForm && uploadStatusText && (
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
                    disabled={savingForm}
                    onClick={closeFormModal}
                    className="cursor-pointer rounded-xl border border-white/15 px-4 py-2 text-sm font-medium text-stone-300 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingForm}
                    className="cursor-pointer rounded-xl bg-[#eab949] px-5 py-2 text-sm font-bold text-[#2b0407] hover:brightness-105 disabled:opacity-60"
                  >
                    {savingForm
                      ? "Uploading & Saving..."
                      : formMode === "add"
                      ? "Save Item"
                      : "Save Changes"}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      )}

      {/* Delete Item Confirmation Modal */}
      {deletingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-item-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#e0ac43]/40 bg-[#1c0205] p-6 text-white shadow-2xl">
            <h2
              id="delete-item-title"
              className="font-display text-xl font-bold text-[#f6dc9b]"
            >
              Delete Item
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-stone-300">
              Are you sure you want to delete{" "}
              <strong className="text-white">
                &ldquo;{deletingItem.title}&rdquo;
              </strong>
              ? This action cannot be undone.
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={confirmingDelete}
                onClick={() => setDeletingItem(null)}
                className="cursor-pointer rounded-xl border border-white/15 px-4 py-2 text-sm font-medium text-stone-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmingDelete}
                onClick={() => void handleDelete()}
                className="cursor-pointer rounded-xl bg-red-600 px-5 py-2 text-sm font-bold text-white transition hover:bg-red-500 disabled:opacity-60"
              >
                {confirmingDelete ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function OwnerItemsPage() {
  return <OwnerShell>{(ctx) => <ItemsContent {...ctx} />}</OwnerShell>;
}
