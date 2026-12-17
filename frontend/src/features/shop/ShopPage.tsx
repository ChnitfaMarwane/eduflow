import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CheckCircle2,
  Coins,
  Lock,
  Shield,
  ShoppingBag,
  Sparkles,
  Store,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useGamification } from '../../context/GamificationContext';
import { useThemeMode } from '../../context/ThemeModeContext';
import { GameButton } from '../../components/ui/GameButton';
import { GameCard } from '../../components/ui/GameCard';
import { shopApi } from './shopApi';
import type {
  ShopCatalogResponse,
  ShopItemCategory,
  ShopItemRarity,
  ShopItemView,
} from './types';

type CategoryFilter = 'ALL' | ShopItemCategory;

const RARITY_STYLES_GAME: Record<ShopItemRarity, string> = {
  COMMON: 'bg-slate-100 text-slate-700 border-slate-300',
  RARE: 'bg-sky-100 text-sky-800 border-sky-300',
  EPIC: 'bg-violet-100 text-violet-800 border-violet-300',
  LEGENDARY: 'bg-amber-100 text-amber-900 border-amber-400',
};

const RARITY_STYLES_CLASSIC: Record<ShopItemRarity, string> = {
  COMMON: 'bg-slate-100 text-slate-600 border-slate-200',
  RARE: 'bg-blue-50 text-blue-700 border-blue-200',
  EPIC: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  LEGENDARY: 'bg-amber-50 text-amber-800 border-amber-200',
};

export function ShopPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { isGameSkin } = useThemeMode();
  const { profile, refreshProfile, refreshRewards } = useGamification();

  const isLearner = user?.role === 'LEARNER';

  const [catalog, setCatalog] = useState<ShopCatalogResponse | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('ALL');
  const [loading, setLoading] = useState(true);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadCatalog = useCallback(async () => {
    if (!isLearner) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await shopApi.getCatalog();
      setCatalog(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('shop.loadError', 'Unable to load the reward shop.')
      );
    } finally {
      setLoading(false);
    }
  }, [isLearner, t]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const displayedCoins = catalog?.coins ?? profile?.coins ?? 0;

  const filteredItems = useMemo(() => {
    const items = catalog?.items ?? [];
    if (selectedCategory === 'ALL') return items;
    return items.filter((item) => item.category === selectedCategory);
  }, [catalog, selectedCategory]);

  const handlePurchase = async (item: ShopItemView) => {
    setBusyItemId(item.id);
    setError(null);
    setNotice(null);
    try {
      const updated = await shopApi.purchaseItem(item.id);
      setCatalog(updated);
      await Promise.all([refreshProfile(), refreshRewards()]);
      setNotice(
        t('shop.purchaseSuccess', 'Purchased {{name}}!', { name: item.name })
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('shop.purchaseError', 'Could not complete purchase.')
      );
    } finally {
      setBusyItemId(null);
    }
  };

  const handleEquip = async (item: ShopItemView) => {
    setBusyItemId(item.id);
    setError(null);
    setNotice(null);
    try {
      const updated = await shopApi.equipItem(item.id);
      setCatalog(updated);
      setNotice(
        t('shop.equipSuccess', 'Equipped {{name}}!', { name: item.name })
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('shop.equipError', 'Could not equip this item.')
      );
    } finally {
      setBusyItemId(null);
    }
  };

  const categoryLabel = (category: CategoryFilter): string => {
    switch (category) {
      case 'ALL':
        return t('shop.categoryAll', 'All Items');
      case 'AVATAR_FRAME':
        return t('shop.categoryAvatarFrame', 'Avatar Frames');
      case 'PROFILE_TITLE':
        return t('shop.categoryProfileTitle', 'Profile Titles');
      case 'MAP_THEME':
        return t('shop.categoryMapTheme', 'Map Themes');
      case 'STREAK_FREEZE':
        return t('shop.categoryStreakFreeze', 'Streak Freezes');
    }
  };

  if (!isLearner) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <GameCard className="p-8 text-center">
          <Lock className="mx-auto h-10 w-10 text-slate-400" />
          <h1 className="mt-3 text-xl font-bold text-slate-900">
            {t('shop.learnerOnlyTitle', 'Learner Reward Shop')}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {t(
              'shop.learnerOnlyMessage',
              'The reward shop is exclusively available to learner accounts.'
            )}
          </p>
        </GameCard>
      </div>
    );
  }

  const categories: CategoryFilter[] = [
    'ALL',
    'AVATAR_FRAME',
    'PROFILE_TITLE',
    'MAP_THEME',
    'STREAK_FREEZE',
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6">
      {/* Header & Coin Balance */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            {isGameSkin ? (
              <Store className="h-7 w-7 text-amber-500" />
            ) : (
              <ShoppingBag className="h-7 w-7 text-[#0056D2]" />
            )}
            <h1
              className={`text-2xl font-bold tracking-tight text-slate-900 ${
                isGameSkin ? 'font-display' : ''
              }`}
            >
              {isGameSkin
                ? t('shop.gameTitle', 'Academy Armory & Merchant')
                : t('shop.classicTitle', 'Learner Rewards Catalog')}
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {isGameSkin
              ? t(
                  'shop.gameSubtitle',
                  'Spend your hard-earned quest coins on cosmetic frames, titles, map themes, and streak shields.'
                )
              : t(
                  'shop.classicSubtitle',
                  'Redeem your learning coins for profile customizations and streak protection.'
                )}
          </p>
        </div>

        <div
          className={`inline-flex items-center gap-2.5 px-4 py-2.5 ${
            isGameSkin
              ? 'rounded-2xl border-2 border-amber-300 bg-gradient-to-b from-amber-50 to-amber-100 shadow-[0_4px_0_rgba(217,119,6,0.22)]'
              : 'rounded-xl border border-slate-200 bg-white'
          }`}
        >
          <Coins className="h-5 w-5 text-amber-500" />
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {t('shop.coinBalance', 'Coin Balance')}
            </div>
            <div className="text-lg font-extrabold text-slate-900" data-testid="shop-coin-balance">
              {displayedCoins}
            </div>
          </div>
        </div>
      </div>

      {/* Equipped Loadout Summary */}
      {catalog && (
        <GameCard variant={isGameSkin ? 'quest' : 'default'} className="p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl bg-white/80 p-3 border border-slate-100">
              <div className="text-xs font-medium text-slate-500">
                {t('shop.equippedFrame', 'Avatar Frame')}
              </div>
              <div className="mt-1 text-sm font-bold text-slate-900">
                {catalog.equippedFrame
                  ? `${catalog.equippedFrame.iconEmoji ?? ''} ${catalog.equippedFrame.name}`
                  : t('shop.noneEquipped', 'None equipped')}
              </div>
            </div>

            <div className="rounded-xl bg-white/80 p-3 border border-slate-100">
              <div className="text-xs font-medium text-slate-500">
                {t('shop.equippedTitle', 'Profile Title')}
              </div>
              <div className="mt-1 text-sm font-bold text-slate-900">
                {catalog.equippedTitle
                  ? `${catalog.equippedTitle.iconEmoji ?? ''} ${catalog.equippedTitle.name}`
                  : t('shop.noneEquipped', 'None equipped')}
              </div>
            </div>

            <div className="rounded-xl bg-white/80 p-3 border border-slate-100">
              <div className="text-xs font-medium text-slate-500">
                {t('shop.equippedMapTheme', 'Map Theme')}
              </div>
              <div className="mt-1 text-sm font-bold text-slate-900">
                {catalog.equippedMapTheme
                  ? `${catalog.equippedMapTheme.iconEmoji ?? ''} ${catalog.equippedMapTheme.name}`
                  : t('shop.noneEquipped', 'None equipped')}
              </div>
            </div>

            <div className="rounded-xl bg-white/80 p-3 border border-slate-100">
              <div className="text-xs font-medium text-slate-500">
                {t('shop.streakFreezesOwned', 'Streak Freezes')}
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <Shield className="h-4 w-4 text-sky-500" />
                <span>{catalog.streakFreezes}</span>
              </div>
            </div>
          </div>
        </GameCard>
      )}

      {/* Alerts */}
      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Category Filter Bar */}
      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-2 text-xs font-bold transition-colors ${
                isGameSkin ? 'rounded-2xl border-2' : 'rounded-lg border'
              } ${
                active
                  ? isGameSkin
                    ? 'border-amber-400 bg-amber-100 text-amber-950'
                    : 'border-[#0056D2] bg-[#0056D2] text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {categoryLabel(cat)}
            </button>
          );
        })}
      </div>

      {/* Catalog Grid */}
      {loading ? (
        <GameCard className="p-8 text-center text-sm text-slate-500">
          {t('shop.loading', 'Loading shop catalog...')}
        </GameCard>
      ) : filteredItems.length === 0 ? (
        <GameCard className="p-8 text-center text-sm text-slate-500">
          {t('shop.emptyCategory', 'No items available in this category yet.')}
        </GameCard>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => {
            const isConsumable = item.category === 'STREAK_FREEZE';
            const canAfford = displayedCoins >= item.priceCoins;
            const isBusy = busyItemId === item.id;
            const rarityClass = isGameSkin
              ? RARITY_STYLES_GAME[item.rarity]
              : RARITY_STYLES_CLASSIC[item.rarity];

            return (
              <GameCard
                key={item.id}
                variant={isGameSkin && item.rarity === 'LEGENDARY' ? 'quest' : 'default'}
                className="flex flex-col justify-between p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={`flex h-12 w-12 items-center justify-center text-2xl ${
                        isGameSkin
                          ? 'rounded-2xl border-2 border-amber-200 bg-amber-50'
                          : 'rounded-xl border border-slate-200 bg-slate-50'
                      }`}
                    >
                      {item.iconEmoji ?? '✨'}
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${rarityClass}`}
                      >
                        {item.rarity}
                      </span>
                      {item.owned && isConsumable && (
                        <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-800">
                          x{item.quantity}
                        </span>
                      )}
                      {item.equipped && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                          <Sparkles className="h-3 w-3" />
                          {t('shop.equippedBadge', 'Equipped')}
                        </span>
                      )}
                    </div>
                  </div>

                  <h3 className="mt-3 text-base font-bold text-slate-900">{item.name}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <div className="inline-flex items-center gap-1.5 text-sm font-extrabold text-amber-700">
                    <Coins className="h-4 w-4 text-amber-500" />
                    <span>{item.priceCoins}</span>
                  </div>

                  {!item.owned || isConsumable ? (
                    <GameButton
                      variant={canAfford ? 'reward' : 'ghost'}
                      size="sm"
                      disabled={!canAfford || isBusy}
                      onClick={() => void handlePurchase(item)}
                    >
                      {isBusy
                        ? t('shop.purchasing', 'Buying...')
                        : !canAfford
                          ? t('shop.insufficientCoins', 'Need Coins')
                          : isConsumable && item.owned
                            ? t('shop.buyAnother', 'Buy +1')
                            : t('shop.purchaseButton', 'Purchase')}
                    </GameButton>
                  ) : item.equipped ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" />
                      {t('shop.activeLabel', 'Active')}
                    </span>
                  ) : (
                    <GameButton
                      variant="play"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => void handleEquip(item)}
                    >
                      {isBusy
                        ? t('shop.equipping', 'Equipping...')
                        : t('shop.equipButton', 'Equip')}
                    </GameButton>
                  )}
                </div>
              </GameCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
