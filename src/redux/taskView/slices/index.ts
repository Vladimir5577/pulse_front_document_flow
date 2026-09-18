import { combineReducers } from '@reduxjs/toolkit';

import taskCardReducer from './card';
import taskContextReducer from './context';

export {
  cardActivitiesFetchError,
  cardActivitiesFetched,
  cardActivitiesLoading,
  cardCommentReadersFetchError,
  cardCommentReadersFetched,
  cardCommentReadersLoading,
  cardViewFetchError,
  cardViewFetched,
  openCardView,
  cardPatched,
  resetCardActivities,
  resetCardCommentReaders,
  resetCardView,
  setTaskViewActiveTab,
} from './card';
export { cardContextMembersReplaced, cardContextOpened, resetCardContext } from './context';

const taskViewReducer = combineReducers({
  card: taskCardReducer,
  context: taskContextReducer,
});

export default taskViewReducer;
