import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Eye,
  Flame,
  GripVertical,
  ImagePlus,
  Minus,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  ShoppingCart,
  UtensilsCrossed,
} from 'lucide-react';
import { encodeImageFileToDataUrl } from '../data/pabiliStore';
import {
  formatPeso,
  Product,
  sortProductsForDisplay,
  Store,
} from '../types/pabili';
import { ProductThumbnail } from './CommonComponents';

const MAX_BEST_SELLERS = 3;

function reorderListByIds(
  list: string[],
  draggedId: string,
  targetId: string
): string[] {
  if (draggedId === targetId) return list;
  const fromIdx = list.indexOf(draggedId);
  const toIdx = list.indexOf(targetId);
  if (fromIdx < 0 || toIdx < 0) return list;
  const next = [...list];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}

type DragGroup = 'bestseller' | 'category' | 'product';

export function MerchantShopPreviewTab({
  store,
  storeProducts,
  canOperateStore,
  onSaveProductOrder,
  onOpenCreatePackagePromo,
  onEditProduct,
}: {
  store: Store;
  storeProducts: Product[];
  canOperateStore: boolean;
  onSaveProductOrder: (
    storeId: string,
    orderedProductIds: string[],
    orderedCategories?: string[]
  ) => Promise<boolean>;
  onOpenCreatePackagePromo: () => void;
  onEditProduct: (product: Product) => void;
}) {
  const sortedBaseProducts = useMemo(
    () => sortProductsForDisplay(storeProducts),
    [storeProducts]
  );
  const baseCategories = useMemo(
    () =>
      Array.from(
        new Set([
          ...(store.menuCategories ?? []),
          ...sortedBaseProducts.map((p) => p.category || 'Menu').filter(Boolean),
        ])
      ),
    [store.menuCategories, sortedBaseProducts]
  );

  const [isEditingOrder, setIsEditingOrder] = useState(false);
  const [draftProductIds, setDraftProductIds] = useState<string[]>(() =>
    sortedBaseProducts.map((p) => p.id)
  );
  const [draftCategories, setDraftCategories] = useState<string[]>(
    () => baseCategories
  );
  const [activeCatFilter, setActiveCatFilter] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Unified pointer-based drag state (works on both desktop mouse & mobile touch)
  const [dragState, setDragState] = useState<{
    group: DragGroup;
    draggedId: string;
    overId: string | null;
  } | null>(null);
  const dragRef = useRef<{
    group: DragGroup;
    draggedId: string;
    overId: string | null;
  } | null>(null);

  useEffect(() => {
    if (!isEditingOrder) {
      setDraftProductIds(sortedBaseProducts.map((p) => p.id));
    }
  }, [sortedBaseProducts, isEditingOrder]);

  useEffect(() => {
    if (!isEditingOrder) {
      setDraftCategories(baseCategories);
    }
  }, [baseCategories, isEditingOrder]);

  const orderedProducts = useMemo(() => {
    const map = new Map(sortedBaseProducts.map((p) => [p.id, p]));
    const list: Product[] = [];
    const seen = new Set<string>();
    for (const id of draftProductIds) {
      const p = map.get(id);
      if (p) {
        list.push(p);
        seen.add(id);
      }
    }
    for (const p of sortedBaseProducts) {
      if (!seen.has(p.id)) list.push(p);
    }
    return list;
  }, [draftProductIds, sortedBaseProducts]);

  const orderedCategories = useMemo(() => {
    const valid = draftCategories.filter((c) => baseCategories.includes(c));
    const missing = baseCategories.filter((c) => !valid.includes(c));
    return [...valid, ...missing];
  }, [draftCategories, baseCategories]);

  const hasUnsavedChanges =
    JSON.stringify(orderedProducts.map((p) => p.id)) !==
      JSON.stringify(sortedBaseProducts.map((p) => p.id)) ||
    JSON.stringify(orderedCategories) !== JSON.stringify(baseCategories);

  // Pointer drag handlers
  useEffect(() => {
    if (!dragState) return;

    const handleMove = (e: PointerEvent) => {
      const active = dragRef.current;
      if (!active) return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const target = el?.closest<HTMLElement>(
        `[data-drag-group="${active.group}"]`
      );
      const nextOverId = target?.dataset.dragId ?? null;
      if (nextOverId && nextOverId !== active.overId) {
        active.overId = nextOverId;
        setDragState({ ...active });
      }
    };

    const handleUp = () => {
      const active = dragRef.current;
      if (active && active.overId && active.overId !== active.draggedId) {
        if (active.group === 'category') {
          setDraftCategories((prev) => {
            const cur =
              prev.length > 0 ? prev : [...baseCategories];
            return reorderListByIds(cur, active.draggedId, active.overId!);
          });
        } else {
          setDraftProductIds((prev) => {
            const cur =
              prev.length > 0 ? prev : sortedBaseProducts.map((p) => p.id);
            return reorderListByIds(cur, active.draggedId, active.overId!);
          });
        }
      }
      dragRef.current = null;
      setDragState(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [dragState, baseCategories, sortedBaseProducts]);

  const startDrag = (
    e: React.PointerEvent,
    group: DragGroup,
    draggedId: string
  ) => {
    if (!isEditingOrder || !canOperateStore) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    const next = { group, draggedId, overId: draggedId };
    dragRef.current = next;
    setDragState(next);
  };

  const handleSave = async () => {
    if (!canOperateStore || isSaving) return;
    setIsSaving(true);
    const ok = await onSaveProductOrder(
      store.id,
      orderedProducts.map((p) => p.id),
      orderedCategories
    );
    setIsSaving(false);
    if (ok) {
      setIsEditingOrder(false);
    }
  };

  const handleResetDraft = () => {
    setDraftProductIds(sortedBaseProducts.map((p) => p.id));
    setDraftCategories(baseCategories);
    dragRef.current = null;
    setDragState(null);
    setIsEditingOrder(false);
  };

  // Top 1, Top 2, Top 3 Best Sellers strictly capped at 3
  const topBestSellers = orderedProducts
    .filter((p) => p.popular && p.available)
    .slice(0, MAX_BEST_SELLERS);
  const allPopularCount = orderedProducts.filter((p) => p.popular).length;
  const extraPromos = orderedProducts.filter(
    (p) =>
      p.isPackagePromo &&
      p.available &&
      !topBestSellers.some((b) => b.id === p.id)
  );
  const visibleCategoryProducts = activeCatFilter
    ? orderedProducts.filter((p) => (p.category || 'Menu') === activeCatFilter)
    : orderedProducts;

  return (
    <div className="space-y-4">
      {/* Control Bar */}
      <div className="bg-white rounded-2xl p-3.5 border border-[#BDDDF4] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <h3 className="font-display text-sm sm:text-base font-bold text-[#0F2438] flex items-center gap-1.5">
            <Eye className="w-4 h-4 text-[#0284C7]" />
            Customer POV Shop Preview
          </h3>
          <p className="text-[11px] text-[#4B6882]">
            {isEditingOrder
              ? 'I-drag lang ang mga card (handle icon) para ilipat ang pwesto, tapos pindutin ang Save Order.'
              : 'Ganito ang nakikita ni customer. Pindutin ang Edit Order para i-drag ang pwesto ng Best Sellers, Categories, at Menu.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canOperateStore && (
            <button
              type="button"
              onClick={onOpenCreatePackagePromo}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Package className="w-3.5 h-3.5" />
              New Package Promo
            </button>
          )}
          {canOperateStore && storeProducts.length > 0 && !isEditingOrder && (
            <button
              type="button"
              onClick={() => setIsEditingOrder(true)}
              className="px-3 py-1.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <GripVertical className="w-3.5 h-3.5" />
              Drag to Edit Order
            </button>
          )}
          {isEditingOrder && (
            <>
              <button
                type="button"
                onClick={handleResetDraft}
                disabled={isSaving}
                className="px-3 py-1.5 rounded-xl border border-[#BDDDF4] bg-[#F3F9FF] text-[#4B6882] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Cancel
              </button>
              <button
                type="button"
                disabled={!hasUnsavedChanges || isSaving}
                onClick={() => void handleSave()}
                className="px-3 py-1.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {isSaving ? 'Saving...' : 'Save Order'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Simulated Customer Shop Container */}
      <div className="bg-[#F3F9FF] rounded-3xl border-2 border-dashed border-[#7DD3FC] p-3.5 sm:p-4 space-y-4">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#BDDDF4]">
          <div className="min-w-0">
            <h4 className="font-display text-lg font-bold text-[#0F2438] truncate">
              {store.name}
            </h4>
            <p className="text-[11px] text-[#4B6882] truncate">
              {store.category} • {store.barangay} •{' '}
              {formatPeso(store.deliveryFee)} base delivery
            </p>
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
              store.openStatus
                ? 'bg-[#D9EEFC] text-[#0C3654]'
                : 'bg-red-100 text-red-800'
            }`}
          >
            {store.openStatus ? 'OPEN' : 'CLOSED'}
          </span>
        </div>

        {/* 1. Top 1, 2, 3 Best Sellers Spotlight */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h5 className="font-display text-sm sm:text-base font-bold text-[#0F2438] inline-flex items-center gap-1.5">
              <Flame className="w-4.5 h-4.5 text-amber-500" />
              Top 3 Best Sellers
            </h5>
            <span className="text-[10px] font-bold text-[#0284C7]">
              {Math.min(MAX_BEST_SELLERS, allPopularCount)} / {MAX_BEST_SELLERS}{' '}
              slots used
            </span>
          </div>

          {topBestSellers.length === 0 ? (
            <div className="bg-white rounded-2xl p-4 border border-[#BDDDF4] text-center space-y-1">
              <p className="text-xs font-semibold text-[#0F2438]">
                Wala ka pang napiling Best Seller (Top 1, 2, o 3).
              </p>
              <p className="text-[11px] text-[#4B6882]">
                I-check ang &ldquo;Mark as Best Seller&rdquo; sa hanggang 3 menu items o Package Promo para bumida sila sa pinaka-itaas ng shop mo!
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {/* TOP 1 Hero */}
              {(() => {
                const hero = topBestSellers[0];
                const orig = hero.originalPrice ?? 0;
                const save = orig > hero.price ? orig - hero.price : 0;
                const isDragging =
                  dragState?.group === 'bestseller' &&
                  dragState.draggedId === hero.id;
                const isOver =
                  dragState?.group === 'bestseller' &&
                  dragState.overId === hero.id &&
                  dragState.draggedId !== hero.id;
                return (
                  <div
                    data-drag-group="bestseller"
                    data-drag-id={hero.id}
                    onPointerDown={(e) => startDrag(e, 'bestseller', hero.id)}
                    className={`bg-gradient-to-br from-[#082F49] via-[#0C4A6E] to-[#0284C7] rounded-2xl overflow-hidden text-white border transition-all select-none ${
                      isEditingOrder ? 'touch-none cursor-grab active:cursor-grabbing' : ''
                    } ${
                      isDragging
                        ? 'opacity-60 scale-[0.98] ring-2 ring-amber-300 border-amber-300'
                        : isOver
                        ? 'ring-2 ring-emerald-400 border-emerald-400'
                        : 'border-[#7DD3FC]/40'
                    }`}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12">
                      <div className="sm:col-span-4 relative h-36 sm:h-auto min-h-[132px] bg-[#0A2540]">
                        <ProductThumbnail
                          imageData={hero.imageData}
                          alt={hero.name}
                          className="w-full h-full object-cover rounded-none border-0 pointer-events-none"
                        />
                        <span className="absolute top-2 left-2 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-400 text-amber-950 shadow-sm">
                          TOP 1
                        </span>
                      </div>
                      <div className="sm:col-span-8 p-3.5 flex flex-col justify-between gap-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                              {hero.isPackagePromo && (
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-emerald-500 text-white">
                                  PACKAGE PROMO
                                </span>
                              )}
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-amber-400 text-amber-950">
                                BEST SELLER
                              </span>
                              {save > 0 && (
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-white text-emerald-700">
                                  Save {formatPeso(save)}
                                </span>
                              )}
                            </div>
                            <h6 className="font-display text-base font-extrabold">
                              {hero.name}
                            </h6>
                            {hero.isPackagePromo &&
                              hero.packageItems &&
                              hero.packageItems.length > 0 && (
                                <p className="text-[11px] text-[#E0F2FE] mt-0.5">
                                  {hero.packageItems.join(' • ')}
                                </p>
                              )}
                          </div>
                          {isEditingOrder && (
                            <span className="p-1.5 rounded-lg bg-white/20 text-white shrink-0">
                              <GripVertical className="w-4 h-4" />
                            </span>
                          )}
                        </div>
                        <div className="flex items-baseline gap-2">
                          <span className="font-display text-lg font-extrabold">
                            {formatPeso(hero.price)}
                          </span>
                          {orig > hero.price && (
                            <span className="text-xs line-through text-[#BAE6FD]">
                              {formatPeso(orig)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* TOP 2 & TOP 3 */}
              {topBestSellers.length > 1 && (
                <div className="grid grid-cols-2 gap-2.5">
                  {topBestSellers.slice(1).map((item, idx) => {
                    const rank = idx + 2;
                    const isDragging =
                      dragState?.group === 'bestseller' &&
                      dragState.draggedId === item.id;
                    const isOver =
                      dragState?.group === 'bestseller' &&
                      dragState.overId === item.id &&
                      dragState.draggedId !== item.id;
                    return (
                      <div
                        key={item.id}
                        data-drag-group="bestseller"
                        data-drag-id={item.id}
                        onPointerDown={(e) =>
                          startDrag(e, 'bestseller', item.id)
                        }
                        className={`bg-white rounded-2xl p-2.5 border space-y-1.5 transition-all select-none ${
                          isEditingOrder
                            ? 'touch-none cursor-grab active:cursor-grabbing'
                            : ''
                        } ${
                          isDragging
                            ? 'opacity-60 scale-[0.98] ring-2 ring-[#0284C7] border-[#0284C7]'
                            : isOver
                            ? 'ring-2 ring-emerald-500 border-emerald-500 bg-emerald-50/40'
                            : 'border-[#BDDDF4]'
                        }`}
                      >
                        <div className="relative h-24 rounded-xl overflow-hidden bg-[#E0F2FE]/50">
                          <ProductThumbnail
                            imageData={item.imageData}
                            alt={item.name}
                            className="w-full h-full object-cover rounded-none border-0 pointer-events-none"
                          />
                          <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-amber-400 text-amber-950 shadow-xs">
                            TOP {rank}
                          </span>
                          {item.isPackagePromo && (
                            <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-emerald-600 text-white">
                              PROMO
                            </span>
                          )}
                          {isEditingOrder && (
                            <span className="absolute top-1.5 right-1.5 p-1 rounded-md bg-white/90 text-[#0284C7] shadow-xs">
                              <GripVertical className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </div>
                        <p className="font-display text-xs font-bold text-[#0F2438] truncate">
                          {item.name}
                        </p>
                        <p className="text-xs font-bold text-[#0284C7]">
                          {formatPeso(item.price)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Extra Package Promos (not inside Top 1–3) */}
          {extraPromos.length > 0 && (
            <div className="pt-1 space-y-1.5">
              <p className="text-xs font-bold text-emerald-800 inline-flex items-center gap-1">
                <Package className="w-3.5 h-3.5" />
                Package Promos ({extraPromos.length})
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {extraPromos.map((promo) => (
                  <div
                    key={promo.id}
                    className="bg-white rounded-2xl p-2 border border-emerald-200 flex items-center gap-2"
                  >
                    <ProductThumbnail
                      imageData={promo.imageData}
                      alt={promo.name}
                      className="w-10 h-10 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-[#0F2438] truncate">
                        {promo.name}
                      </p>
                      <p className="text-[10px] font-bold text-emerald-700">
                        {formatPeso(promo.price)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 2. Menu Categories Drag Order */}
        {orderedCategories.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h5 className="font-display text-sm sm:text-base font-bold text-[#0F2438]">
                Menu Categories {isEditingOrder ? '(Drag to reorder)' : ''}
              </h5>
              {activeCatFilter && (
                <button
                  type="button"
                  onClick={() => setActiveCatFilter(null)}
                  className="text-[11px] font-bold text-[#0284C7] hover:underline cursor-pointer"
                >
                  Show All Items
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {orderedCategories.map((cat, idx) => {
                const count = orderedProducts.filter(
                  (p) => (p.category || 'Menu') === cat
                ).length;
                const selected = activeCatFilter === cat;
                const isDragging =
                  dragState?.group === 'category' && dragState.draggedId === cat;
                const isOver =
                  dragState?.group === 'category' &&
                  dragState.overId === cat &&
                  dragState.draggedId !== cat;
                return (
                  <div
                    key={cat}
                    data-drag-group="category"
                    data-drag-id={cat}
                    onPointerDown={(e) => startDrag(e, 'category', cat)}
                    onClick={() => {
                      if (!isEditingOrder) {
                        setActiveCatFilter(selected ? null : cat);
                      }
                    }}
                    className={`bg-white rounded-2xl p-2.5 border flex items-center justify-between gap-2 transition-all select-none ${
                      isEditingOrder
                        ? 'touch-none cursor-grab active:cursor-grabbing'
                        : 'cursor-pointer hover:bg-[#F8FBFF]'
                    } ${
                      isDragging
                        ? 'opacity-60 scale-[0.98] ring-2 ring-[#0284C7] border-[#0284C7]'
                        : isOver
                        ? 'ring-2 ring-emerald-500 border-emerald-500 bg-emerald-50/40'
                        : selected
                        ? 'border-[#0284C7] ring-1 ring-[#0284C7]'
                        : 'border-[#BDDDF4]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="w-6 h-6 rounded-lg bg-[#E0F2FE] text-[#0284C7] text-[11px] font-extrabold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="font-display text-xs font-bold text-[#0F2438] truncate">
                          {cat}
                        </p>
                        <p className="text-[10px] text-[#4B6882]">
                          {count} item{count === 1 ? '' : 's'}
                        </p>
                      </div>
                    </div>
                    {isEditingOrder ? (
                      <GripVertical className="w-4 h-4 text-[#0284C7] shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-[#0284C7] shrink-0" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 3. Full Menu Drag Order */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h5 className="font-display text-sm sm:text-base font-bold text-[#0F2438]">
              {activeCatFilter
                ? `${activeCatFilter} (${visibleCategoryProducts.length})`
                : `All Menu Items (${visibleCategoryProducts.length})`}
            </h5>
            {isEditingOrder && (
              <span className="text-[11px] font-semibold text-amber-700">
                I-drag para ilipat, tapos Save Order.
              </span>
            )}
          </div>

          {visibleCategoryProducts.length === 0 ? (
            <div className="bg-white rounded-2xl p-6 text-center text-xs text-[#4B6882] border border-[#BDDDF4]">
              <UtensilsCrossed className="w-7 h-7 text-[#0284C7] mx-auto mb-1.5" />
              Wala pang menu items dito. Magdagdag muna sa Menu tab.
            </div>
          ) : (
            <div className="space-y-2">
              {visibleCategoryProducts.map((prod, idx) => {
                const orig = prod.originalPrice ?? 0;
                const bestSellerRank = topBestSellers.findIndex(
                  (b) => b.id === prod.id
                );
                const isDragging =
                  dragState?.group === 'product' &&
                  dragState.draggedId === prod.id;
                const isOver =
                  dragState?.group === 'product' &&
                  dragState.overId === prod.id &&
                  dragState.draggedId !== prod.id;
                return (
                  <div
                    key={prod.id}
                    data-drag-group="product"
                    data-drag-id={prod.id}
                    onPointerDown={(e) => startDrag(e, 'product', prod.id)}
                    className={`bg-white rounded-2xl p-3 border shadow-xs flex items-center gap-3 transition-all select-none ${
                      isEditingOrder
                        ? 'touch-none cursor-grab active:cursor-grabbing'
                        : ''
                    } ${
                      isDragging
                        ? 'opacity-60 scale-[0.98] ring-2 ring-[#0284C7] border-[#0284C7]'
                        : isOver
                        ? 'ring-2 ring-emerald-500 border-emerald-500 bg-emerald-50/40'
                        : prod.available
                        ? 'border-[#BDDDF4]'
                        : 'border-slate-200 opacity-75'
                    }`}
                  >
                    <span className="w-7 h-7 rounded-xl bg-[#E0F2FE] text-[#0284C7] text-xs font-extrabold flex items-center justify-center shrink-0">
                      #{idx + 1}
                    </span>
                    <ProductThumbnail
                      imageData={prod.imageData}
                      alt={prod.name}
                      className="w-12 h-12 shrink-0 pointer-events-none"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h6 className="font-display text-xs sm:text-sm font-bold text-[#0F2438] truncate">
                          {prod.name}
                        </h6>
                        {prod.isPackagePromo && (
                          <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-emerald-100 text-emerald-800">
                            PROMO
                          </span>
                        )}
                        {bestSellerRank >= 0 && (
                          <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 text-amber-800">
                            TOP {bestSellerRank + 1}
                          </span>
                        )}
                        {!prod.available && (
                          <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-red-100 text-red-700">
                            SOLD OUT
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#0284C7] font-semibold">
                        {prod.category} • {formatPeso(prod.price)}
                        {orig > prod.price && (
                          <span className="ml-1.5 text-[#4B6882] line-through font-normal">
                            {formatPeso(orig)}
                          </span>
                        )}
                      </p>
                      {prod.isPackagePromo &&
                        prod.packageItems &&
                        prod.packageItems.length > 0 && (
                          <p className="text-[10px] text-[#4B6882] truncate">
                            {prod.packageItems.join(' • ')}
                          </p>
                        )}
                    </div>
                    {isEditingOrder ? (
                      <GripVertical className="w-5 h-5 text-[#0284C7] shrink-0" />
                    ) : (
                      canOperateStore && (
                        <button
                          type="button"
                          onClick={() => onEditProduct(prod)}
                          className="p-1.5 rounded-lg hover:bg-[#E6F3FD] text-[#0F2438] shrink-0 cursor-pointer"
                          title="Edit item"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Customer-style Package Promo Builder
 * Step 1: Browse & pick items from your own shop just like a customer ordering (categories + square photo cards + sticky basket bar)
 * Step 2: Set Combo Name, Photo, Promo Price (shows savings), Freebies, and Best Seller (max 3: Top 1, 2, 3)
 */
export function PackagePromoDialog({
  store,
  initial,
  menuItems,
  availableCategories,
  otherBestSellerCount,
  onDismiss,
  onSave,
}: {
  store: Store;
  initial: Product | null;
  menuItems: Product[];
  availableCategories: string[];
  otherBestSellerCount: number;
  onDismiss: () => void;
  onSave: (
    name: string,
    description: string,
    category: string,
    promoPrice: number,
    available: boolean,
    popular: boolean,
    imageData: string,
    packageItems: string[],
    originalPrice: number
  ) => void;
}) {
  const regularItems = useMemo(
    () =>
      sortProductsForDisplay(
        menuItems.filter(
          (p) => !p.isPackagePromo && (!initial || p.id !== initial.id)
        )
      ),
    [menuItems, initial]
  );

  const browseCategories = useMemo(
    () =>
      Array.from(
        new Set(regularItems.map((p) => p.category || 'Menu').filter(Boolean))
      ),
    [regularItems]
  );

  const bestSellerSlotsFull =
    otherBestSellerCount >= MAX_BEST_SELLERS && !initial?.popular;

  const [step, setStep] = useState<'PICK' | 'DETAILS'>(
    initial ? 'PICK' : 'PICK'
  );
  const [selectedBrowseCat, setSelectedBrowseCat] = useState<string>('All');
  const [name, setName] = useState(initial?.name ?? '');
  const [desc, setDesc] = useState(initial?.description ?? '');
  const [category, setCategory] = useState(
    initial?.category ||
      (availableCategories.find((c) => c.toLowerCase().includes('promo')) ??
        'Package Promos')
  );
  const [selectedQtyById, setSelectedQtyById] = useState<Record<string, number>>(
    () => {
      const init: Record<string, number> = {};
      if (initial?.packageItems && initial.packageItems.length > 0) {
        for (const label of initial.packageItems) {
          const match = label.match(/^(\d+)x\s+(.+)$/i);
          const qty = match ? Math.max(1, Number(match[1])) : 1;
          const itemName = (match ? match[2] : label).trim().toLowerCase();
          const found = regularItems.find(
            (p) => p.name.trim().toLowerCase() === itemName
          );
          if (found) {
            init[found.id] = (init[found.id] ?? 0) + qty;
          }
        }
      }
      return init;
    }
  );
  const [manualItemsText, setManualItemsText] = useState<string>(() => {
    if (!initial?.packageItems || initial.packageItems.length === 0) return '';
    const unmatched = initial.packageItems.filter((label) => {
      const match = label.match(/^(\d+)x\s+(.+)$/i);
      const itemName = (match ? match[2] : label).trim().toLowerCase();
      return !regularItems.some(
        (p) => p.name.trim().toLowerCase() === itemName
      );
    });
    return unmatched.join(', ');
  });
  const [promoPriceText, setPromoPriceText] = useState(
    initial ? String(initial.price) : ''
  );
  const [popular, setPopular] = useState(
    initial ? initial.popular : otherBestSellerCount < MAX_BEST_SELLERS
  );
  const [available] = useState(initial?.available ?? true);
  const [imageData, setImageData] = useState(initial?.imageData ?? '');
  const [isProcessing, setIsProcessing] = useState(false);

  const selectedList = regularItems.filter(
    (item) => (selectedQtyById[item.id] ?? 0) > 0
  );
  const totalPickedQty = selectedList.reduce(
    (sum, item) => sum + (selectedQtyById[item.id] ?? 0),
    0
  );
  const autoOriginalPrice = selectedList.reduce(
    (sum, item) => sum + item.price * (selectedQtyById[item.id] ?? 0),
    0
  );
  const manualExtras = manualItemsText
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const comboLabels = [
    ...selectedList.map((item) => `${selectedQtyById[item.id]}x ${item.name}`),
    ...manualExtras,
  ].slice(0, 20);

  const visibleGridItems =
    selectedBrowseCat === 'All'
      ? regularItems
      : regularItems.filter((p) => (p.category || 'Menu') === selectedBrowseCat);

  const promoPrice = Number(promoPriceText) || 0;
  const originalPrice =
    autoOriginalPrice > 0
      ? autoOriginalPrice
      : initial?.originalPrice ?? promoPrice;
  const savings =
    originalPrice > promoPrice && promoPrice > 0
      ? originalPrice - promoPrice
      : 0;
  const hasPhoto = initial !== null || imageData.trim().length > 0;

  const adjustItemQty = (item: Product, delta: 1 | -1) => {
    setSelectedQtyById((prev) => {
      const cur = prev[item.id] ?? 0;
      const next = Math.max(0, Math.min(20, cur + delta));
      const copy = { ...prev };
      if (next === 0) {
        delete copy[item.id];
      } else {
        copy[item.id] = next;
      }
      return copy;
    });
    if (delta > 0 && !imageData && item.imageData) {
      setImageData(item.imageData);
    }
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsProcessing(true);
    const encoded = await encodeImageFileToDataUrl(file, 360, 0.78);
    if (encoded) setImageData(encoded);
    setIsProcessing(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#F3F9FF] flex flex-col">
      {/* Customer-style Sticky Top Header */}
      <header className="sticky top-0 z-10 bg-white border-b border-[#BDDDF4] px-4 py-3 shadow-2xs">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (step === 'DETAILS') {
                  setStep('PICK');
                } else {
                  onDismiss();
                }
              }}
              className="p-2 rounded-xl hover:bg-[#E0F2FE] text-[#0F2438] cursor-pointer shrink-0"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h3 className="font-display text-base sm:text-lg font-bold text-[#0F2438] truncate">
                {step === 'PICK'
                  ? initial
                    ? `Edit Combo • ${store.name}`
                    : `Build Package Promo • ${store.name}`
                  : 'Set Combo Price & Details'}
              </h3>
              <p className="text-[11px] text-[#4B6882] truncate">
                {step === 'PICK'
                  ? 'Parang oorder ka lang sa sarili mong shop — i-add ang mga kasama sa combo!'
                  : `${totalPickedQty} item${totalPickedQty === 1 ? '' : 's'} napili • Regular Total: ${formatPeso(originalPrice)}`}
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold shrink-0">
            {step === 'PICK' ? 'STEP 1/2' : 'STEP 2/2'}
          </span>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto">
        {step === 'PICK' ? (
          <div className="max-w-3xl mx-auto px-4 pt-3 pb-28 space-y-4">
            {/* Category Tabs (identical feel to customer browsing) */}
            {browseCategories.length > 0 && (
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedBrowseCat('All')}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border cursor-pointer ${
                    selectedBrowseCat === 'All'
                      ? 'bg-[#0284C7] text-white border-[#0284C7]'
                      : 'bg-white text-[#4B6882] border-[#BDDDF4] hover:bg-[#E0F2FE]'
                  }`}
                >
                  All ({regularItems.length})
                </button>
                {browseCategories.map((cat) => {
                  const count = regularItems.filter(
                    (p) => (p.category || 'Menu') === cat
                  ).length;
                  const active = selectedBrowseCat === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedBrowseCat(cat)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border cursor-pointer ${
                        active
                          ? 'bg-[#0284C7] text-white border-[#0284C7]'
                          : 'bg-white text-[#4B6882] border-[#BDDDF4] hover:bg-[#E0F2FE]'
                      }`}
                    >
                      {cat} ({count})
                    </button>
                  );
                })}
              </div>
            )}

            {/* Square Product Card Grid (exact CustomerDashboard look & feel) */}
            {visibleGridItems.length === 0 ? (
              <div className="bg-white rounded-2xl p-6 text-center border border-[#BDDDF4]/70 space-y-2">
                <UtensilsCrossed className="w-8 h-8 text-[#0284C7] mx-auto" />
                <p className="text-sm font-bold text-[#0F2438]">
                  Wala ka pang regular menu items dito.
                </p>
                <p className="text-xs text-[#4B6882]">
                  Pwede ka pa ring magpatuloy sa Step 2 at i-type nang manual ang mga kasama sa combo.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {visibleGridItems.map((product) => {
                  const qty = selectedQtyById[product.id] ?? 0;
                  return (
                    <div
                      key={product.id}
                      className={`bg-white rounded-[18px] p-2.5 sm:p-3 border shadow-xs aspect-square flex flex-col justify-between gap-2 overflow-hidden transition-all ${
                        qty > 0
                          ? 'border-[#0284C7] ring-2 ring-[#0284C7]/25'
                          : 'border-[#BDDDF4]/80'
                      }`}
                    >
                      <div className="relative flex-1 min-h-0 w-full rounded-xl overflow-hidden bg-[#E0F2FE]/50 border border-[#BDDDF4]/50">
                        <ProductThumbnail
                          imageData={product.imageData}
                          alt={product.name}
                          className="w-full h-full object-cover rounded-none border-0"
                        />
                        {qty > 0 && (
                          <span className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#0284C7] text-white shadow-xs">
                            {qty}x in combo
                          </span>
                        )}
                      </div>

                      <div className="space-y-1 shrink-0">
                        <h4 className="font-display text-xs sm:text-sm font-bold text-[#0F2438] truncate">
                          {product.name}
                        </h4>
                        <div className="flex items-center justify-between gap-1.5">
                          <p className="text-xs sm:text-sm font-bold text-[#0284C7]">
                            {formatPeso(product.price)}
                          </p>
                          {qty === 0 ? (
                            <button
                              type="button"
                              onClick={() => adjustItemQty(product, 1)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-[11px] font-bold cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              Add
                            </button>
                          ) : (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => adjustItemQty(product, -1)}
                                className="w-6.5 h-6.5 rounded-lg bg-[#E6F3FD] hover:bg-[#D9EEFC] text-[#0F2438] flex items-center justify-center cursor-pointer"
                                aria-label="Decrease quantity"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="text-xs font-bold w-4 text-center">
                                {qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => adjustItemQty(product, 1)}
                                className="w-6.5 h-6.5 rounded-lg bg-[#E6F3FD] hover:bg-[#D9EEFC] text-[#0F2438] flex items-center justify-center cursor-pointer"
                                aria-label="Increase quantity"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* STEP 2: Checkout-style Combo Details */
          <div className="max-w-lg mx-auto px-4 pt-4 pb-10 space-y-3.5">
            <div className="bg-white rounded-3xl p-4 sm:p-5 border border-[#BDDDF4] shadow-xs space-y-3.5">
              {/* Combo Basket Summary */}
              <div className="bg-[#F3F9FF] rounded-2xl p-3 border border-[#BDDDF4]/70 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#0F2438]">
                    Combo Basket ({totalPickedQty}{' '}
                    {totalPickedQty === 1 ? 'item' : 'items'})
                  </p>
                  <button
                    type="button"
                    onClick={() => setStep('PICK')}
                    className="text-[11px] font-bold text-[#0284C7] hover:underline cursor-pointer"
                  >
                    + Add / Edit Items
                  </button>
                </div>
                {selectedList.length === 0 ? (
                  <p className="text-[11px] text-[#4B6882]">
                    Walang napiling item mula sa menu — pwede mong i-type sa ibaba.
                  </p>
                ) : (
                  <div className="space-y-1">
                    {selectedList.map((item) => {
                      const q = selectedQtyById[item.id] ?? 0;
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between text-xs text-[#0F2438]"
                        >
                          <span>
                            {q}x {item.name}
                          </span>
                          <span className="font-semibold">
                            {formatPeso(item.price * q)}
                          </span>
                        </div>
                      );
                    })}
                    <div className="border-t border-[#BDDDF4] pt-1 flex items-center justify-between text-xs font-bold text-[#0284C7]">
                      <span>Regular Combined Total</span>
                      <span>{formatPeso(autoOriginalPrice)}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Photo */}
              <div className="flex items-center gap-3">
                <ProductThumbnail
                  imageData={imageData}
                  alt="Package promo photo"
                  className="w-16 h-16 shrink-0"
                />
                <div className="space-y-1 flex-1">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#BDDDF4] bg-[#F3F9FF] hover:bg-[#E0F2FE] text-xs font-bold text-[#0284C7] cursor-pointer">
                    <ImagePlus className="w-4 h-4" />
                    {isProcessing
                      ? 'Loading photo...'
                      : !imageData
                      ? 'Add Combo Photo*'
                      : 'Change Combo Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoChange}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-[#4B6882] mb-1">
                    Package / Combo Name*
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Barkada Sisig Bundle"
                    className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4B6882] mb-1">
                    Category*
                  </label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="Package Promos"
                    className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4B6882] mb-1">
                  Extra Freebies / Manual Items (optional, comma-separated)
                </label>
                <input
                  type="text"
                  value={manualItemsText}
                  onChange={(e) => setManualItemsText(e.target.value)}
                  placeholder="e.g., 1x Free Iced Tea, Extra Gravy"
                  className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end">
                <div>
                  <label className="block text-xs font-semibold text-[#4B6882] mb-1">
                    Package Promo Price (₱)*
                  </label>
                  <input
                    type="number"
                    value={promoPriceText}
                    onChange={(e) => setPromoPriceText(e.target.value)}
                    placeholder={
                      autoOriginalPrice > 0
                        ? `e.g., ${Math.max(1, Math.round(autoOriginalPrice * 0.85))}`
                        : 'e.g., 199'
                    }
                    className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-sm"
                  />
                </div>
                {savings > 0 && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-xs text-emerald-800 font-bold">
                    Customer saves {formatPeso(savings)} (
                    {Math.round((savings / originalPrice) * 100)}% OFF)!
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4B6882] mb-1">
                  Description (Optional)
                </label>
                <textarea
                  rows={2}
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  placeholder="Good for 2–3 persons, limited time bundle!"
                  className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2 text-sm"
                />
              </div>

              <div className="space-y-1">
                <label
                  className={`inline-flex items-center gap-2 text-sm ${
                    bestSellerSlotsFull
                      ? 'text-slate-400 cursor-not-allowed'
                      : 'text-[#0F2438] cursor-pointer'
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={bestSellerSlotsFull}
                    checked={popular && !bestSellerSlotsFull}
                    onChange={(e) => setPopular(e.target.checked)}
                  />
                  Mark as Best Seller (
                  {Math.min(
                    MAX_BEST_SELLERS,
                    otherBestSellerCount + (popular ? 1 : 0)
                  )}
                  /{MAX_BEST_SELLERS})
                </label>
                {bestSellerSlotsFull && (
                  <p className="text-[11px] font-semibold text-amber-700">
                    May 3 Best Sellers ka na (Top 1, 2, 3). I-uncheck muna ang isa para i-feature ito.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStep('PICK')}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#4B6882] hover:bg-[#E6F3FD] cursor-pointer"
                >
                  ← Back to Menu
                </button>
                <button
                  type="button"
                  disabled={
                    name.trim().length < 2 ||
                    category.trim().length < 2 ||
                    promoPrice < 1 ||
                    promoPrice > 50000 ||
                    comboLabels.length === 0 ||
                    !hasPhoto ||
                    isProcessing
                  }
                  onClick={() =>
                    onSave(
                      name,
                      desc,
                      category.trim(),
                      promoPrice,
                      available,
                      popular && !bestSellerSlotsFull,
                      imageData,
                      comboLabels,
                      originalPrice
                    )
                  }
                  className="px-5 py-2.5 rounded-xl text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-40 cursor-pointer"
                >
                  {initial ? 'Save Promo Changes' : 'Publish Package Promo'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Customer-style Sticky Bottom Combo Basket Bar (Step 1 only) */}
      {step === 'PICK' && (
        <div className="sticky bottom-0 z-20 px-4 pb-4 pt-2 bg-gradient-to-t from-[#F3F9FF] via-[#F3F9FF] to-transparent">
          <button
            type="button"
            onClick={() => setStep('DETAILS')}
            className="w-full max-w-3xl mx-auto bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl px-4 py-3.5 shadow-lg flex items-center justify-between gap-3 cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-full bg-white/20 text-xs font-extrabold flex items-center justify-center">
                {totalPickedQty}
              </span>
              <div className="text-left">
                <p className="text-xs sm:text-sm font-extrabold leading-tight flex items-center gap-1.5">
                  <ShoppingCart className="w-4 h-4" />
                  {totalPickedQty > 0
                    ? 'Next: Set Combo Price & Details'
                    : 'Continue with Manual Items'}
                </p>
                {autoOriginalPrice > 0 && (
                  <p className="text-[11px] text-emerald-100">
                    Regular Total: {formatPeso(autoOriginalPrice)}
                  </p>
                )}
              </div>
            </div>
            <ChevronRight className="w-5 h-5 shrink-0" />
          </button>
        </div>
      )}
    </div>
  );
}
