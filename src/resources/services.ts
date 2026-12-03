import type { HttpClient } from "../core/http.js";
import { pathId } from "../core/path.js";
import { pickDefined } from "../core/pick.js";
import type {
  DeleteResult,
  RequestOptions,
  Service,
  ServiceCreateParams,
  ServiceUpdateParams,
} from "../types.js";

const CREATE_KEYS = ["name", "description", "imageUrls"] as const;
const UPDATE_KEYS = [...CREATE_KEYS, "isActive"] as const;

/** Services on the Page that owns the API key. List returns an array, not a page. */
export class ServicesResource {
  constructor(private readonly http: HttpClient) {}

  /**
   * `GET /v1/services`.
   *
   * @example
   * const services = await client.services.list();
   */
  list(options?: RequestOptions): Promise<Service[]> {
    return this.http.request({ method: "GET", path: "/v1/services", options });
  }

  /**
   * `POST /v1/services`. New services are active. At most 3 images. A full plan returns 403.
   *
   * @example
   * const service = await client.services.create({ name: "Cắt tóc nam", description: "45 phút" });
   */
  create(body: ServiceCreateParams, options?: RequestOptions): Promise<Service> {
    return this.http.request({
      method: "POST",
      path: "/v1/services",
      body: pickDefined(body, CREATE_KEYS),
      options,
      idempotency: "auto",
    });
  }

  /**
   * `GET /v1/services/:serviceId`.
   *
   * @example
   * const service = await client.services.retrieve("svc_123");
   */
  retrieve(serviceId: string, options?: RequestOptions): Promise<Service> {
    return this.http.request({
      method: "GET",
      path: `/v1/services/${pathId(serviceId, "serviceId")}`,
      options,
    });
  }

  /**
   * `PUT /v1/services/:serviceId`. Send only the fields to change.
   *
   * @example
   * await client.services.update("svc_123", { isActive: false });
   */
  update(serviceId: string, body: ServiceUpdateParams, options?: RequestOptions): Promise<Service> {
    return this.http.request({
      method: "PUT",
      path: `/v1/services/${pathId(serviceId, "serviceId")}`,
      body: pickDefined(body, UPDATE_KEYS),
      options,
    });
  }

  /**
   * `DELETE /v1/services/:serviceId`.
   *
   * @example
   * await client.services.delete("svc_123");
   */
  delete(serviceId: string, options?: RequestOptions): Promise<DeleteResult> {
    return this.http.request({
      method: "DELETE",
      path: `/v1/services/${pathId(serviceId, "serviceId")}`,
      options,
    });
  }
}
