import type { UserType } from "../Auth";
import type { Comments } from "../Comments";

export type FetchPostsType = {
  data: Post[];
};

export type AllNewsResponseType = {
  data: {
    posts: Post[];
    totalCount: number;
    page: number;
    pageSize: number;
  };
};

type CountryVote = {
  country: string;
  likes: number;
  dislikes: number;
  comments: number;
};

export type PostPrediction = {
  url: string;
  event_title: string;
  market_id: string;
  market_slug: string;
  market_question: string;
  outcome: "Yes" | "No";
  token_id: string;
  image?: string;
  tags?: string[];
  /** The chance (0 to 1) the author gave the outcome when publishing; absent on older posts. */
  probability?: number;
};

export type Post = {
  id: number;
  created_at: string;
  updated_at: string;
  user_id: number;
  title: string;
  content: string;
  categories: string[];
  is_external: boolean;
  author: string;
  post_slug?: string;
  slug: string;
  description: string;
  source_url: string;
  source_name: string;
  prediction?: PostPrediction;
  hedge?: PostPrediction;
  url_to_image: string;
  version: number;
  type?: "entry" | "post";
  comments: Comments;
  user: UserType;
  sentences: Sentence[];
  likes?: number;
  dislikes?: number;
  user_vote?: 1 | -1 | 0;
  entries?: Post[];
  comments_count?: number;
  userId?: number;
  total_comments: number;
  entries_count?: number;
  country_votes?: CountryVote[];
  publishedAt?: string;
  url?: string;
  source?: {
    name: string;
    url: string;
  };
};

export type Sentence = {
  id: string;
  position: number;
  entry_id: number;
  content: string;
  opinions: SentenceOpinion;
};

type SentenceOpinion = {
  comments: SentenceOpinionComment[];
  dislikes: number;
  likes: number;
  sentence_id: string;
};

type SentenceOpinionComment = {
  user: number;
  text: string;
};

export type NewPostType = Omit<
  Post,
  | "id"
  | "created_at"
  | "updated_at"
  | "user"
  | "comments_count"
  | "user_id"
  | "userId"
  | "version"
  | "comments"
  | "sentences"
  | "total_comments"
>;
