import { combineReducers } from '@reduxjs/toolkit';

import taskCardReducer from './card';
import taskContextReducer from './context';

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
  setTaskViewActiveTab,
} from './card';
export { cardContextMembersReplaced, cardContextOpened, resetCardContext } from './context';

const taskViewReducer = combineReducers({
  card: taskCardReducer,
  context: taskContextReducer,
});

export default taskViewReducer;
