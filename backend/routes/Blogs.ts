import { Router, type Response } from "express";
import { sessionManager, type SessionManager } from "../src/auth/session";
import { blogService, BlogNotFoundError, type BlogService } from "../src/blog/blog-service";
import { blogIdParamsSchema, blogListQuerySchema } from "../src/blog/blog-schemas";
import { commentRateLimiter, type CommentRateLimiter } from "../src/blog/comment-rate-limit";
import { emptyObjectSchema, parseOrRespond } from "../src/http/validation";
import { logRouteError } from "../src/http/route-error-log";
import { userService, type UserService } from "../src/user/user-service";

type Dependencies = { blogs: BlogService; comments: CommentRateLimiter; sessions: SessionManager; users: UserService };

function blogError(error: unknown, response: Response) {
  if (error instanceof BlogNotFoundError) {
    response.status(404).json({ error: error.message });
    return;
  }
  logRouteError("public.blogs", error);
  response.status(503).json({ error: "Blogs are unavailable. Please try again." });
}

export function createBlogsRouter({ blogs, comments, sessions, users }: Dependencies) {
  const router = Router();
  void comments;
  void sessions;
  void users;

  router.get("/blogs", async (request, response) => {
    if (!parseOrRespond(emptyObjectSchema, request.params, response)) return;
    const query = parseOrRespond(blogListQuerySchema, request.query, response);
    if (!query) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    try { response.json(await blogs.listPublishedPosts(query.page)); }
    catch (error) { blogError(error, response); }
  });

  router.get("/blogs/:id", async (request, response) => {
    const params = parseOrRespond(blogIdParamsSchema, request.params, response);
    if (!params) return;
    if (!parseOrRespond(emptyObjectSchema, request.query, response)) return;
    if (!parseOrRespond(emptyObjectSchema, request.body ?? {}, response)) return;
    try {
      response.json({ post: await blogs.getPublishedPost(params.id) });
    } catch (error) { blogError(error, response); }
  });

  return router;
}

export default createBlogsRouter({ blogs: blogService, comments: commentRateLimiter, sessions: sessionManager, users: userService });
