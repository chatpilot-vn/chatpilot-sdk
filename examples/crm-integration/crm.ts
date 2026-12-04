export interface CrmContact {
  externalId: string;
  source?: string;
  name?: string;
  phone?: string;
  address?: string;
}

export interface CrmAdapter {
  upsert(contact: CrmContact): Promise<void>;
}

export class MemoryCrm implements CrmAdapter {
  readonly contacts = new Map<string, CrmContact>();

  async upsert(contact: CrmContact): Promise<void> {
    const current = this.contacts.get(contact.externalId);
    this.contacts.set(contact.externalId, { ...current, ...defined(contact) });
  }
}

/** HTTP adapter. The URL is your CRM, not ChatPilot. No ChatPilot key is sent here. */
export class HttpCrm implements CrmAdapter {
  constructor(
    private readonly endpoint: string,
    private readonly fetchImpl: typeof fetch = globalThis.fetch,
  ) {}

  async upsert(contact: CrmContact): Promise<void> {
    const response = await this.fetchImpl(this.endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(defined(contact)),
    });
    if (!response.ok) throw new Error(`CRM upsert failed with HTTP ${response.status}.`);
  }
}

function defined(contact: CrmContact): CrmContact {
  const next: CrmContact = { externalId: contact.externalId };
  if (contact.source) next.source = contact.source;
  if (contact.name) next.name = contact.name;
  if (contact.phone) next.phone = contact.phone;
  if (contact.address) next.address = contact.address;
  return next;
}
