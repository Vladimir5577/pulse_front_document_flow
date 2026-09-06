import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { DEFAULT_INVENTORY_PAGE_SIZE } from '@/features/Inventory/constants';
import type {
  InventoryAccessApiResponse,
  InventoryCategory,
  InventoryFilters,
  InventoryHistoryEntry,
  InventoryItem,
  InventoryListApiResponse,
  InventoryMyItemsApiResponse,
  InventoryNomenclature,
  InventoryNomenclatureListApiResponse,
  InventoryNomenclatureSort,
  InventoryOrganizationOption,
  InventorySort,
  InventoryState,
  InventoryUpd,
  InventoryUpdDetailApiResponse,
  InventoryUpdFile,
  InventoryUpdFilters,
  InventoryUpdListApiResponse,
} from '@/types/features/inventory';

const DEFAULT_FILTERS: InventoryFilters = {
  search: '',
  organizationId: '',
  categoryId: '',
  nomenclatureId: '',
  status: '',
  ownership: '',
  assignedToId: '',
  updId: '',
};

const DEFAULT_UPD_FILTERS: InventoryUpdFilters = {
  search: '',
  organizationId: '',
  dateFrom: '',
  dateTo: '',
};

/** Совпадает с умолчанием бэкенда: ItemRepository сортирует по createdAt DESC. */
const DEFAULT_SORT: InventorySort = { column: 'createdAt', direction: 'DESC' };

const initialState: InventoryState = {
  items: [],
  page: 1,
  pageSize: DEFAULT_INVENTORY_PAGE_SIZE,
  total: 0,
  filters: DEFAULT_FILTERS,
  sort: DEFAULT_SORT,
  loading: false,
  error: null,

  selectedItemId: null,

  detail: null,
  detailLoading: false,
  detailError: null,

  history: [],
  historyLoading: false,
  historyItemId: null,

  saveLoading: false,
  actionLoading: false,

  categories: [],
  categoriesLoading: false,
  categoriesLoaded: false,

  nomenclature: [],
  nomenclatureLoading: false,
  nomenclatureLoaded: false,
  nomenclaturePage: 1,
  nomenclatureTotal: 0,
  nomenclatureSearch: '',
  nomenclatureSort: { column: 'createdAt', direction: 'DESC' },

  nomenclatureOptions: [],
  nomenclatureOptionsLoading: false,

  organizations: [],
  organizationsLoading: false,
  organizationsLoaded: false,

  accessRows: [],
  accessLoading: false,
  accessCanManage: false,

  myItems: [],
  myItemsPage: 1,
  myItemsTotal: 0,
  myItemsSearch: '',
  myItemsLoading: false,
  myItemsError: null,

  updList: [],
  updPage: 1,
  updTotal: 0,
  updFilters: DEFAULT_UPD_FILTERS,
  updLoading: false,
  updError: null,
  updCanManage: false,

  updOptions: [],
  updOptionsLoading: false,
  updOptionsLoaded: false,

  updDetail: null,
  updFiles: [],
  updDetailLoading: false,
  updFileBusy: false,
};

/** Операция вернула товар целиком — обновляем и строку списка, и открытую карточку. */
const replaceItem = (state: InventoryState, item: InventoryItem): void => {
  state.items = state.items.map((row) => (row.id === item.id ? item : row));
  if (state.detail?.id === item.id) {
    state.detail = item;
  }
};

const inventorySlice = createSlice({
  name: 'inventory',
  initialState,
  reducers: {
    inventoryListFetch: (state) => {
      state.loading = true;
      state.error = null;
    },
    inventoryListFetched: (state, action: PayloadAction<InventoryListApiResponse>) => {
      state.loading = false;
      state.items = action.payload.items;
      state.page = action.payload.pagination.current_page;
      state.pageSize = action.payload.pagination.items_per_page;
      state.total = action.payload.pagination.total_items;
    },
    inventoryListFetchError: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },
    inventoryFiltersChanged: (state, action: PayloadAction<Partial<InventoryFilters>>) => {
      state.filters = { ...state.filters, ...action.payload };
      state.page = 1;
    },
    inventoryFiltersReset: (state) => {
      state.filters = DEFAULT_FILTERS;
      state.page = 1;
    },
    /** Сортировку «Сбросить фильтры» намеренно не трогает: это способ смотреть, а не сужать. */
    inventorySortChanged: (state, action: PayloadAction<InventorySort>) => {
      state.sort = action.payload;
      state.page = 1;
    },

    setSelectedInventoryItem: (state, action: PayloadAction<number | null>) => {
      state.selectedItemId = action.payload;
    },

    inventoryDetailFetch: (state) => {
      state.detailLoading = true;
      state.detailError = null;
    },
    inventoryDetailFetched: (state, action: PayloadAction<InventoryItem>) => {
      state.detailLoading = false;
      state.detail = action.payload;
      state.items = state.items.map((row) => (row.id === action.payload.id ? action.payload : row));
    },
    inventoryDetailFetchError: (state, action: PayloadAction<string>) => {
      state.detailLoading = false;
      state.detailError = action.payload;
    },
    resetInventoryDetail: (state) => {
      state.detail = null;
      state.detailError = null;
      state.history = [];
      state.historyItemId = null;
    },

    /**
     * Отметку ставим в момент запроса, а не ответа: иначе между отправкой и приходом
     * эффект успел бы дёрнуть загрузку второй раз.
     */
    inventoryHistoryFetch: (state, action: PayloadAction<number>) => {
      state.historyLoading = true;
      state.historyItemId = action.payload;
    },
    inventoryHistoryFetched: (
      state,
      action: PayloadAction<{ itemId: number; history: InventoryHistoryEntry[] }>,
    ) => {
      // Ответ по уже закрытой позиции приходит с чужим itemId — такую ленту
      // нельзя показывать под текущей карточкой.
      if (state.historyItemId !== action.payload.itemId) return;
      state.historyLoading = false;
      state.history = action.payload.history;
    },
    inventoryHistoryFetchError: (state, action: PayloadAction<number>) => {
      if (state.historyItemId !== action.payload) return;
      state.historyLoading = false;
      // Позиция осталась помеченной как загруженная, хотя ленты нет — снимаем
      // отметку, иначе эффект больше не повторит запрос.
      state.historyItemId = null;
    },

    inventorySave: (state) => {
      state.saveLoading = true;
    },
    inventorySaved: (state, action: PayloadAction<InventoryItem>) => {
      state.saveLoading = false;
      replaceItem(state, action.payload);
    },
    inventorySaveError: (state) => {
      state.saveLoading = false;
    },

    inventoryAction: (state) => {
      state.actionLoading = true;
    },
    inventoryActionDone: (state, action: PayloadAction<InventoryItem>) => {
      state.actionLoading = false;
      replaceItem(state, action.payload);
    },
    inventoryActionError: (state) => {
      state.actionLoading = false;
    },

    inventoryCategoriesFetch: (state) => {
      state.categoriesLoading = true;
    },
    inventoryCategoriesFetched: (state, action: PayloadAction<InventoryCategory[]>) => {
      state.categoriesLoading = false;
      state.categoriesLoaded = true;
      state.categories = action.payload;
    },
    inventoryCategoriesFetchError: (state) => {
      state.categoriesLoading = false;
    },

    inventoryNomenclatureFetch: (state) => {
      state.nomenclatureLoading = true;
    },
    inventoryNomenclatureFetched: (
      state,
      action: PayloadAction<{
        nomenclature: InventoryNomenclature[];
        pagination?: InventoryNomenclatureListApiResponse['pagination'];
      }>,
    ) => {
      state.nomenclatureLoading = false;
      state.nomenclatureLoaded = true;
      state.nomenclature = action.payload.nomenclature;
      if (action.payload.pagination) {
        state.nomenclaturePage = action.payload.pagination.current_page;
        state.nomenclatureTotal = action.payload.pagination.total_items;
      }
    },
    inventoryNomenclatureFetchError: (state) => {
      state.nomenclatureLoading = false;
    },
    inventoryNomenclatureSearchChanged: (state, action: PayloadAction<string>) => {
      state.nomenclatureSearch = action.payload;
      state.nomenclaturePage = 1;
    },
    inventoryNomenclatureSortChanged: (state, action: PayloadAction<InventoryNomenclatureSort>) => {
      state.nomenclatureSort = action.payload;
      state.nomenclaturePage = 1;
    },

    inventoryNomenclatureOptionsFetch: (state) => {
      state.nomenclatureOptionsLoading = true;
    },
    inventoryNomenclatureOptionsFetched: (
      state,
      action: PayloadAction<InventoryNomenclature[]>,
    ) => {
      state.nomenclatureOptionsLoading = false;
      state.nomenclatureOptions = action.payload;
    },
    inventoryNomenclatureOptionsFetchError: (state) => {
      state.nomenclatureOptionsLoading = false;
    },
    /** Только что заведённый вид — вверх текущего списка пикера, без повторного поиска. */
    inventoryNomenclatureOptionPrepended: (
      state,
      action: PayloadAction<InventoryNomenclature>,
    ) => {
      const next = action.payload;
      state.nomenclatureOptions = [
        next,
        ...state.nomenclatureOptions.filter((row) => row.id !== next.id),
      ];
    },

    inventoryOrganizationsFetch: (state) => {
      state.organizationsLoading = true;
    },
    inventoryOrganizationsFetched: (state, action: PayloadAction<InventoryOrganizationOption[]>) => {
      state.organizationsLoading = false;
      state.organizationsLoaded = true;
      state.organizations = action.payload;
    },
    inventoryOrganizationsFetchError: (state) => {
      state.organizationsLoading = false;
    },

    inventoryAccessFetch: (state) => {
      state.accessLoading = true;
    },
    inventoryAccessFetched: (state, action: PayloadAction<InventoryAccessApiResponse>) => {
      state.accessLoading = false;
      state.accessRows = action.payload.access;
      state.accessCanManage = action.payload.canManage;
    },
    inventoryAccessFetchError: (state) => {
      state.accessLoading = false;
    },

    inventoryMyItemsFetch: (state) => {
      state.myItemsLoading = true;
      state.myItemsError = null;
    },
    inventoryMyItemsFetched: (state, action: PayloadAction<InventoryMyItemsApiResponse>) => {
      state.myItemsLoading = false;
      state.myItems = action.payload.items;
      state.myItemsPage = action.payload.pagination.current_page;
      state.myItemsTotal = action.payload.pagination.total_items;
    },
    inventoryMyItemsFetchError: (state, action: PayloadAction<string>) => {
      state.myItemsLoading = false;
      state.myItemsError = action.payload;
    },
    inventoryMyItemsSearchChanged: (state, action: PayloadAction<string>) => {
      state.myItemsSearch = action.payload;
      state.myItemsPage = 1;
    },

    inventoryUpdListFetch: (state) => {
      state.updLoading = true;
      state.updError = null;
    },
    inventoryUpdListFetched: (state, action: PayloadAction<InventoryUpdListApiResponse>) => {
      state.updLoading = false;
      state.updList = action.payload.upd;
      state.updPage = action.payload.pagination.current_page;
      state.updTotal = action.payload.pagination.total_items;
      state.updCanManage = action.payload.canManage;
    },
    inventoryUpdListFetchError: (state, action: PayloadAction<string>) => {
      state.updLoading = false;
      state.updError = action.payload;
    },
    inventoryUpdFiltersChanged: (state, action: PayloadAction<Partial<InventoryUpdFilters>>) => {
      state.updFilters = { ...state.updFilters, ...action.payload };
      state.updPage = 1;
    },
    inventoryUpdFiltersReset: (state) => {
      state.updFilters = DEFAULT_UPD_FILTERS;
      state.updPage = 1;
    },

    inventoryUpdOptionsFetch: (state) => {
      state.updOptionsLoading = true;
    },
    inventoryUpdOptionsFetched: (state, action: PayloadAction<InventoryUpd[]>) => {
      state.updOptionsLoading = false;
      state.updOptionsLoaded = true;
      state.updOptions = action.payload;
    },
    inventoryUpdOptionsFetchError: (state) => {
      state.updOptionsLoading = false;
    },
    /** Список документов изменился — пикер должен перечитать при следующем открытии. */
    invalidateInventoryUpdOptions: (state) => {
      state.updOptionsLoaded = false;
    },

    inventoryUpdDetailFetch: (state) => {
      state.updDetailLoading = true;
    },
    inventoryUpdDetailFetched: (state, action: PayloadAction<InventoryUpdDetailApiResponse>) => {
      state.updDetailLoading = false;
      state.updDetail = action.payload.upd;
      state.updFiles = action.payload.files;
    },
    inventoryUpdDetailFetchError: (state) => {
      state.updDetailLoading = false;
    },
    /** Карточка закрыта — чистим, иначе при открытии следующей мелькнут чужие файлы. */
    resetInventoryUpdDetail: (state) => {
      state.updDetail = null;
      state.updFiles = [];
    },

    inventoryUpdFileBusy: (state, action: PayloadAction<boolean>) => {
      state.updFileBusy = action.payload;
    },
    inventoryUpdFilesFetched: (state, action: PayloadAction<InventoryUpdFile[]>) => {
      state.updFiles = action.payload;
    },
  },
});

export const {
  inventoryListFetch,
  inventoryListFetched,
  inventoryListFetchError,
  inventoryFiltersChanged,
  inventoryFiltersReset,
  inventorySortChanged,
  setSelectedInventoryItem,
  inventoryDetailFetch,
  inventoryDetailFetched,
  inventoryDetailFetchError,
  resetInventoryDetail,
  inventoryHistoryFetch,
  inventoryHistoryFetched,
  inventoryHistoryFetchError,
  inventorySave,
  inventorySaved,
  inventorySaveError,
  inventoryAction,
  inventoryActionDone,
  inventoryActionError,
  inventoryCategoriesFetch,
  inventoryCategoriesFetched,
  inventoryCategoriesFetchError,
  inventoryNomenclatureFetch,
  inventoryNomenclatureFetched,
  inventoryNomenclatureFetchError,
  inventoryNomenclatureSearchChanged,
  inventoryNomenclatureSortChanged,
  inventoryNomenclatureOptionsFetch,
  inventoryNomenclatureOptionsFetched,
  inventoryNomenclatureOptionsFetchError,
  inventoryNomenclatureOptionPrepended,
  inventoryOrganizationsFetch,
  inventoryOrganizationsFetched,
  inventoryOrganizationsFetchError,
  inventoryAccessFetch,
  inventoryAccessFetched,
  inventoryAccessFetchError,
  inventoryMyItemsFetch,
  inventoryMyItemsFetched,
  inventoryMyItemsFetchError,
  inventoryMyItemsSearchChanged,
  inventoryUpdListFetch,
  inventoryUpdListFetched,
  inventoryUpdListFetchError,
  inventoryUpdFiltersChanged,
  inventoryUpdFiltersReset,
  inventoryUpdOptionsFetch,
  inventoryUpdOptionsFetched,
  inventoryUpdOptionsFetchError,
  invalidateInventoryUpdOptions,
  inventoryUpdDetailFetch,
  inventoryUpdDetailFetched,
  inventoryUpdDetailFetchError,
  resetInventoryUpdDetail,
  inventoryUpdFileBusy,
  inventoryUpdFilesFetched,
} = inventorySlice.actions;

export const { actions: inventoryActions, reducer: inventoryReducer } = inventorySlice;
export default inventoryReducer;
