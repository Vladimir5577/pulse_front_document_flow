import { combineReducers, configureStore } from '@reduxjs/toolkit';
import authSlice, { clearUser } from '@/redux/auth/authSlice';
import analyticsSlice from '@/redux/analyticsFinance/analyticsSlice';
import analyticsEmployeesSlice from '@/redux/analyticsEmployees/analyticsEmployeesSlice';
import analyticsSummarySlice from '@/redux/analyticsSummary/analyticsSummarySlice';
import analyticsAppealsSlice from '@/redux/analyticsAppeals/analyticsAppealsSlice';
import analyticsTkoSlice from '@/redux/analyticsTko/analyticsTkoSlice';
import analyticsTransportSlice from '@/redux/analyticsTransport/analyticsTransportSlice';
import analyticsClientsDepartmentSlice from '@/redux/analyticsClientsDepartment/analyticsClientsDepartmentSlice';
import analyticsReportsSlice from '@/redux/analyticsReports/analyticsReportsSlice';
import analyticsSettingsSlice from '@/redux/analyticsSettings/analyticsSettingsSlice';
import analyticsFiltersSlice from '@/redux/analyticsFilters/analyticsFiltersSlice';
import organizationsSlice from '@/redux/organizations/organizationsSlice';
import usersSlice from '@/redux/users/usersSlice';
import projectsSlice from '@/redux/projects/slices';
import documentsFlowSlice from '@/redux/documentsFlow/documentsFlowSlice';
import notificationsSlice from '@/redux/notifications/notificationsSlice';
import newsSlice from '@/redux/news/newsSlice';
import vacancySlice from '@/redux/vacancies/vacancySlice';
import vacanciesFeedbackSlice from '@/redux/vacanciesFeedback/vacanciesFeedbackSlice';
import contractApplicationsSlice from '@/redux/contractApplications/contractApplicationsSlice';
import citizenAppealsSlice from '@/redux/citizenAppeals/citizenAppealsSlice';
import inventorySlice from '@/redux/inventory/inventorySlice';
import acknowledgmentSlice from '@/redux/acknowledgment/acknowledgmentSlice';
import purchasesSlice from '@/redux/purchases/purchasesSlice';
import tasksSlice from '@/redux/tasks/tasksSlice';
import taskViewSlice from '@/redux/taskView/slices';
import helpDeskTourSlice from '@/redux/helpDesk/helpDeskTourSlice';
import voicemailSlice from '@/redux/voicemail/voicemailSlice';
import restGamesSlice from '@/redux/restGames/restGamesSlice';
import bastionSlice from '@/redux/restGames/bastionSlice';
import polygonsSlice from '@/redux/polygons/polygonsSlice';
import tkoFillSlice from '@/redux/tkoFill/tkoFillSlice';
import fileGroupsSlice from '@/redux/fileGroups/fileGroupsSlice';
import { authStorageMiddleware } from '@/redux/middleware/authStorageListener';

const appReducer = combineReducers({
  auth: authSlice,
  analytics: analyticsSlice,
  analyticsEmployees: analyticsEmployeesSlice,
  analyticsSummary: analyticsSummarySlice,
  analyticsAppeals: analyticsAppealsSlice,
  analyticsTko: analyticsTkoSlice,
  analyticsTransport: analyticsTransportSlice,
  analyticsClientsDepartment: analyticsClientsDepartmentSlice,
  analyticsReports: analyticsReportsSlice,
  analyticsSettings: analyticsSettingsSlice,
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
  inventory: inventorySlice,
  acknowledgment: acknowledgmentSlice,
  purchases: purchasesSlice,
  tasks: tasksSlice,
  taskView: taskViewSlice,
  helpDeskTour: helpDeskTourSlice,
  voicemail: voicemailSlice,
  restGames: restGamesSlice,
  bastion: bastionSlice,
  polygons: polygonsSlice,
  tkoFill: tkoFillSlice,
  fileGroups: fileGroupsSlice,
});

// при clearUser, undefined — это только вход в редьюсер: «прошлого state нет».
// Каждый slice на это отвечает своим initialState, и в Redux попадает уже он.
const rootReducer: typeof appReducer = (state, action) =>
  appReducer(clearUser.match(action) ? undefined : state, action);

export const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefaultMiddleware) => getDefaultMiddleware()
    .prepend(authStorageMiddleware),
});

export type AppStore = typeof store;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
