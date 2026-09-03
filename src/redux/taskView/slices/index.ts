import { combineReducers } from '@reduxjs/toolkit';

import taskCardReducer from './card';
import taskContextReducer from './context';
import { activeTabReducer, rightsDeniedModalOpenReducer } from './ui';

export {
  cardActivitiesFetchError,
  cardActivitiesFetched,
  cardActivitiesLoading,
  cardViewFetchError,
  cardViewFetched,
  openCardView,
  cardPatched,
  resetCardActivities,
  resetCardView,
} from './card';
export { cardContextMembersReplaced, cardContextOpened, resetCardContext } from './context';
export { setRightsDeniedModalOpen, setTaskViewActiveTab } from './ui';

const taskViewReducer = combineReducers({
  card: taskCardReducer,
  context: taskContextReducer,
  activeTab: activeTabReducer,
  rightsDeniedModalOpen: rightsDeniedModalOpenReducer,
});

export default taskViewReducer;
