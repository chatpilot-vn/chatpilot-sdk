import type { HttpClient } from "../core/http.js";
import { pathId } from "../core/path.js";
import { pickDefined } from "../core/pick.js";
import type {
  DeleteResult,
  Faq,
  FaqCreateParams,
  FaqUpdateParams,
  RequestOptions,
} from "../types.js";

const CREATE_KEYS = ["question", "answer", "category", "imageUrls", "order"] as const;
const UPDATE_KEYS = [...CREATE_KEYS, "isActive"] as const;

/** FAQs on the Page that owns the API key. List returns an array, not a page. */
export class FaqsResource {
  constructor(private readonly http: HttpClient) {}

  /**
   * `GET /v1/faqs`.
   *
   * @example
   * const faqs = await client.faqs.list();
   */
  list(options?: RequestOptions): Promise<Faq[]> {
    return this.http.request({ method: "GET", path: "/v1/faqs", options });
  }

  /**
   * `POST /v1/faqs`. A full plan returns 403.
   *
   * @example
   * const faq = await client.faqs.create({
   *   question: "Ship mất bao lâu?",
   *   answer: "Nội thành 1–2 ngày.",
   * });
   */
  create(body: FaqCreateParams, options?: RequestOptions): Promise<Faq> {
    return this.http.request({
      method: "POST",
      path: "/v1/faqs",
      body: pickDefined(body, CREATE_KEYS),
      options,
      idempotency: "auto",
    });
  }

  /**
   * `GET /v1/faqs/:faqId`.
   *
   * @example
   * const faq = await client.faqs.retrieve("faq_123");
   */
  retrieve(faqId: string, options?: RequestOptions): Promise<Faq> {
    return this.http.request({
      method: "GET",
      path: `/v1/faqs/${pathId(faqId, "faqId")}`,
      options,
    });
  }

  /**
   * `PUT /v1/faqs/:faqId`. Send only the fields to change. `order: 0` is kept.
   *
   * @example
   * await client.faqs.update("faq_123", { order: 0, isActive: true });
   */
  update(faqId: string, body: FaqUpdateParams, options?: RequestOptions): Promise<Faq> {
    return this.http.request({
      method: "PUT",
      path: `/v1/faqs/${pathId(faqId, "faqId")}`,
      body: pickDefined(body, UPDATE_KEYS),
      options,
    });
  }

  /**
   * `DELETE /v1/faqs/:faqId`.
   *
   * @example
   * await client.faqs.delete("faq_123");
   */
  delete(faqId: string, options?: RequestOptions): Promise<DeleteResult> {
    return this.http.request({
      method: "DELETE",
      path: `/v1/faqs/${pathId(faqId, "faqId")}`,
      options,
    });
  }
}
