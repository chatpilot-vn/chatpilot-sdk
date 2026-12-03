import type { HttpClient } from "../core/http.js";
import { pathId } from "../core/path.js";
import { pickDefined } from "../core/pick.js";
import type {
  DeleteResult,
  Product,
  ProductCreateParams,
  ProductUpdateParams,
  RequestOptions,
} from "../types.js";

const CREATE_KEYS = [
  "name",
  "price",
  "description",
  "currency",
  "imageUrls",
  "sku",
  "tags",
] as const;
const UPDATE_KEYS = [...CREATE_KEYS, "isActive"] as const;

/**
 * Products on the Page that owns the API key.
 * `GET /v1/products` returns an array, not a page.
 * Synced products (`source` other than `"local"`) must be edited in the source system.
 */
export class ProductsResource {
  constructor(private readonly http: HttpClient) {}

  /**
   * `GET /v1/products`.
   *
   * @example
   * const products = await client.products.list();
   */
  list(options?: RequestOptions): Promise<Product[]> {
    return this.http.request({ method: "GET", path: "/v1/products", options });
  }

  /**
   * `POST /v1/products`. New products are active. A full plan returns 403.
   *
   * @example
   * const product = await client.products.create({ name: "Áo thun", price: 199000, sku: "AO-01" });
   */
  create(body: ProductCreateParams, options?: RequestOptions): Promise<Product> {
    return this.http.request({
      method: "POST",
      path: "/v1/products",
      body: pickDefined(body, CREATE_KEYS),
      options,
      idempotency: "auto",
    });
  }

  /**
   * `GET /v1/products/:productId`.
   *
   * @example
   * const product = await client.products.retrieve("prod_123");
   */
  retrieve(productId: string, options?: RequestOptions): Promise<Product> {
    return this.http.request({
      method: "GET",
      path: `/v1/products/${pathId(productId, "productId")}`,
      options,
    });
  }

  /**
   * `PUT /v1/products/:productId`. Send only the fields to change.
   *
   * @example
   * await client.products.update("prod_123", { price: 179000, isActive: false });
   */
  update(productId: string, body: ProductUpdateParams, options?: RequestOptions): Promise<Product> {
    return this.http.request({
      method: "PUT",
      path: `/v1/products/${pathId(productId, "productId")}`,
      body: pickDefined(body, UPDATE_KEYS),
      options,
    });
  }

  /**
   * `DELETE /v1/products/:productId`.
   *
   * @example
   * await client.products.delete("prod_123");
   */
  delete(productId: string, options?: RequestOptions): Promise<DeleteResult> {
    return this.http.request({
      method: "DELETE",
      path: `/v1/products/${pathId(productId, "productId")}`,
      options,
    });
  }
}
