import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { PurchaseCategoriesState, PurchaseCategory } from '@/types/features/purchaseCategories';

const initialState: PurchaseCategoriesState = {
  items: [],
  loading: false,
  loaded: false,
  error: null,
};

const purchaseCategoriesSlice = createSlice({
  name: 'purchaseCategories',
  initialState,
  reducers: {
    purchaseCategoriesFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    purchaseCategoriesFetched: (state, action: PayloadAction<PurchaseCategory[]>) => {
      state.loading = false;
      state.loaded = true;
      state.items = action.payload;
    },
    purchaseCategoriesFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    /** Точечное обновление одной категории (ответ create/update/items-CRUD). */
    purchaseCategoryUpserted: (state, action: PayloadAction<PurchaseCategory>) => {
      const index = state.items.findIndex((item) => item.id === action.payload.id);
      if (index === -1) {
        state.items.push(action.payload);
        state.items.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
      } else {
        state.items[index] = action.payload;
      }
    },
    purchaseCategoryDeleted: (state, action: PayloadAction<number>) => {
      state.items = state.items.filter((item) => item.id !== action.payload);
    },
  },
});

export const {
  purchaseCategoriesFetch,
  purchaseCategoriesFetched,
  purchaseCategoriesFetchError,
  purchaseCategoryUpserted,
  purchaseCategoryDeleted,
} = purchaseCategoriesSlice.actions;

export const { reducer: purchaseCategoriesReducer } = purchaseCategoriesSlice;
export default purchaseCategoriesReducer;
