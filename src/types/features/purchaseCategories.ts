export interface PurchaseCategoryItem {
  id: number;
  name: string;
}

export interface PurchaseCategory {
  id: number;
  name: string;
  items: PurchaseCategoryItem[];
}

export interface PurchaseCategoriesState {
  items: PurchaseCategory[];
  loading: boolean;
  loaded: boolean;
  error: string | null;
}
