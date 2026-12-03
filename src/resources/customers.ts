import type { HttpClient } from "../core/http.js";
import { paginate } from "../core/pagination.js";
import { pickDefined } from "../core/pick.js";
import type { Customer, CustomerList, ListCustomersParams, RequestOptions } from "../types.js";

const LIST_KEYS = ["search", "source", "tag", "page", "limit"] as const;

/**
 * Read customers of the Page that owns the API key.
 * Internal notes and `pageId` are not part of the response.
 */
export class CustomersResource {
  constructor(private readonly http: HttpClient) {}

  /**
   * `GET /v1/customers`.
   *
   * @example
   * const page = await client.customers.list({ search: "Nguyễn", limit: 20 });
   */
  list(params: ListCustomersParams = {}, options?: RequestOptions): Promise<CustomerList> {
    return this.http.request({
      method: "GET",
      path: "/v1/customers",
      query: pickDefined(params, LIST_KEYS),
      options,
    });
  }

  /**
   * Walk every customer matching the filters, starting at `params.page` or 1.
   *
   * @example
   * for await (const customer of client.customers.listAll({ tag: "vip" })) {
   *   console.log(customer.senderId);
   * }
   */
  listAll(params: ListCustomersParams = {}, options?: RequestOptions): AsyncGenerator<Customer> {
    const start = params.page ?? 1;
    return paginate(async (page) => {
      const result = await this.list({ ...params, page }, options);
      return { items: result.customers, totalPages: result.totalPages };
    }, start);
  }
}
