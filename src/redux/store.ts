import { configureStore } from '@reduxjs/toolkit';
import authSlice from '@/redux/auth/authSlice';
import analyticsSlice from '@/redux/analyticsFinance/analyticsSlice';
import analyticsEmployeesSlice from '@/redux/analyticsEmployees/analyticsEmployeesSlice';
import analyticsSummarySlice from '@/redux/analyticsSummary/analyticsSummarySlice';
import analyticsAppealsSlice from '@/redux/analyticsAppeals/analyticsAppealsSlice';
import analyticsTkoSlice from '@/redux/analyticsTko/analyticsTkoSlice';
import analyticsTransportSlice from '@/redux/analyticsTransport/analyticsTransportSlice';
import analyticsClientsDepartmentSlice from '@/redux/analyticsClientsDepartment/analyticsClientsDepartmentSlice';
import analyticsReportsSlice from '@/redux/analyticsReports/analyticsReportsSlice';
import analyticsFiltersSlice from '@/redux/analyticsFilters/analyticsFiltersSlice';
import organizationsSlice from '@/redux/organizations/organizationsSlice';
import usersSlice from '@/redux/users/usersSlice';
import projectsSlice from '@/redux/projects/projectsSlice';
import documentsFlowSlice from '@/redux/documentsFlow/documentsFlowSlice';
import notificationsSlice from '@/redux/notifications/notificationsSlice';
import newsSlice from '@/redux/news/newsSlice';
import vacancySlice from '@/redux/vacancies/vacancySlice';
import vacanciesFeedbackSlice from '@/redux/vacanciesFeedback/vacanciesFeedbackSlice';
import contractApplicationsSlice from '@/redux/contractApplications/contractApplicationsSlice';
import citizenAppealsSlice from '@/redux/citizenAppeals/citizenAppealsSlice';
import purchasesSlice from '@/redux/purchases/purchasesSlice';
import myTasksSlice from '@/redux/myTasks/myTasksSlice';
import helpDeskTourSlice from '@/redux/helpDesk/helpDeskTourSlice';
import inventoryDevicesSlice from '@/redux/inventory/inventoryDevicesSlice';
import inventoryDictionariesSlice from '@/redux/inventory/inventoryDictionariesSlice';
import inventoryDocumentsSlice from '@/redux/inventory/inventoryDocumentsSlice';
import inventoryImportSlice from '@/redux/inventory/inventoryImportSlice';
import inventoryReconciliationSlice from '@/redux/inventory/inventoryReconciliationSlice';
import inventoryReportsSlice from '@/redux/inventory/inventoryReportsSlice';
import inventoryStockSlice from '@/redux/inventory/inventoryStockSlice';
import warehouseSlice from '@/redux/warehouse/warehouseSlice';
import warehouseImportSlice from '@/redux/warehouse/warehouseImportSlice';
import { authStorageListenerMiddleware } from '@/redux/middleware/authStorageListener';

export const store = configureStore({
  reducer: {
    auth: authSlice,
    analytics: analyticsSlice,
    analyticsEmployees: analyticsEmployeesSlice,
    analyticsSummary: analyticsSummarySlice,
    analyticsAppeals: analyticsAppealsSlice,
    analyticsTko: analyticsTkoSlice,
    analyticsTransport: analyticsTransportSlice,
    analyticsClientsDepartment: analyticsClientsDepartmentSlice,
    analyticsReports: analyticsReportsSlice,
    analyticsFilters: analyticsFiltersSlice,
    organizations: organizationsSlice,
    users: usersSlice,
    projects: projectsSlice,
    documentsFlow: documentsFlowSlice,
    notifications: notificationsSlice,
    news: newsSlice,
    vacancies: vacancySlice,
    vacanciesFeedback: vacanciesFeedbackSlice,
    contractApplications: contractApplicationsSlice,
    citizenAppeals: citizenAppealsSlice,
    purchases: purchasesSlice,
    myTasks: myTasksSlice,
    helpDeskTour: helpDeskTourSlice,
    inventoryDevices: inventoryDevicesSlice,
    inventoryDictionaries: inventoryDictionariesSlice,
    inventoryDocuments: inventoryDocumentsSlice,
    inventoryImport: inventoryImportSlice,
    inventoryReconciliation: inventoryReconciliationSlice,
    inventoryReports: inventoryReportsSlice,
    inventoryStock: inventoryStockSlice,
    warehouse: warehouseSlice,
    warehouseImport: warehouseImportSlice,
  },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware()
    .prepend(authStorageListenerMiddleware.middleware),
});

export type AppStore = typeof store;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
