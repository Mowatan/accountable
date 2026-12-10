import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { moveDeal } from "../lib/board";
import { api } from "./client";
import type {
  Activity,
  Contact,
  ContactDetail,
  ContactImpact,
  Dashboard,
  Deal,
  DealDetail,
  DealImpact,
  Organization,
  OrganizationDetail,
  OrganizationImpact,
  Stage,
} from "./types";

export const keys = {
  organizations: ["organizations"] as const,
  organization: (id: number) => ["organizations", id] as const,
  contacts: ["contacts"] as const,
  contact: (id: number) => ["contacts", id] as const,
  deals: ["deals"] as const,
  deal: (id: number) => ["deals", id] as const,
  dashboard: ["dashboard"] as const,
};

// ---------- reads ----------

export const useOrganizations = () =>
  useQuery({ queryKey: keys.organizations, queryFn: () => api.get<Organization[]>("/organizations") });
export const useOrganization = (id: number) =>
  useQuery({ queryKey: keys.organization(id), queryFn: () => api.get<OrganizationDetail>(`/organizations/${id}`) });
export const useContacts = () => useQuery({ queryKey: keys.contacts, queryFn: () => api.get<Contact[]>("/contacts") });
export const useContact = (id: number) =>
  useQuery({ queryKey: keys.contact(id), queryFn: () => api.get<ContactDetail>(`/contacts/${id}`) });
export const useDeals = () => useQuery({ queryKey: keys.deals, queryFn: () => api.get<Deal[]>("/deals") });
export const useDeal = (id: number) =>
  useQuery({ queryKey: keys.deal(id), queryFn: () => api.get<DealDetail>(`/deals/${id}`) });
export const useDashboard = () =>
  useQuery({ queryKey: keys.dashboard, queryFn: () => api.get<Dashboard>("/dashboard") });

export const impactPath = {
  organization: (id: number) => `/organizations/${id}/delete-impact`,
  contact: (id: number) => `/contacts/${id}/delete-impact`,
  deal: (id: number) => `/deals/${id}/delete-impact`,
};
export type Impact = OrganizationImpact | ContactImpact | DealImpact;
export const useImpact = <T extends Impact>(path: string | null) =>
  useQuery({ queryKey: ["impact", path], queryFn: () => api.get<T>(path!), enabled: path !== null, gcTime: 0 });

// ---------- writes ----------

/**
 * Any change can touch figures on several screens (a deal's stage moves the dashboard, an organization's
 * name shows on its deals), so every write refreshes every cached read. The data is small, so this is cheap.
 */
function useWrite<TArgs, TResult>(
  fn: (args: TArgs) => Promise<TResult>,
  deletes?: "organizations" | "contacts" | "deals",
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (_data, args) => {
      // A deleted record's own page is about to be left, so it isn't fetched again (it would be a 404).
      const gone = (key: readonly unknown[]) => deletes !== undefined && key[0] === deletes && key[1] === args;
      void client.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "impact" && !gone(q.queryKey) });
    },
  });
}

export type Payload = Record<string, unknown>;

export const useSaveOrganization = () =>
  useWrite(({ id, body }: { id?: number; body: Payload }) =>
    id ? api.patch<Organization>(`/organizations/${id}`, body) : api.post<Organization>("/organizations", body),
  );
export const useDeleteOrganization = () =>
  useWrite((id: number) => api.delete(`/organizations/${id}`), "organizations");

export const useSaveContact = () =>
  useWrite(({ id, body }: { id?: number; body: Payload }) =>
    id ? api.patch<Contact>(`/contacts/${id}`, body) : api.post<Contact>("/contacts", body),
  );
export const useDeleteContact = () => useWrite((id: number) => api.delete(`/contacts/${id}`), "contacts");

export const useSaveDeal = () =>
  useWrite(({ id, body }: { id?: number; body: Payload }) =>
    id ? api.patch<Deal>(`/deals/${id}`, body) : api.post<Deal>("/deals", body),
  );
/** Change a deal's stage from its page, like dropping it at the top of the new column. */
export const useChangeStage = () =>
  useWrite(({ id, stage }: { id: number; stage: Stage }) => api.post<Deal[]>(`/deals/${id}/move`, { stage, index: 0 }));
export const useDeleteDeal = () => useWrite((id: number) => api.delete(`/deals/${id}`), "deals");

export const useSaveActivity = () =>
  useWrite(({ id, body }: { id?: number; body: Payload }) =>
    id ? api.patch<Activity>(`/activities/${id}`, body) : api.post<Activity>("/activities", body),
  );
export const useDeleteActivity = () => useWrite((id: number) => api.delete(`/activities/${id}`));

/** Drag a card on the board: the board changes at once, and goes back if the server says no. */
export function useMoveDeal(todayIso: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, stage, index }: { id: number; stage: Stage; index: number }) =>
      api.post<Deal[]>(`/deals/${id}/move`, { stage, index }),
    onMutate: async ({ id, stage, index }) => {
      await client.cancelQueries({ queryKey: keys.deals, exact: true });
      const before = client.getQueryData<Deal[]>(keys.deals);
      if (before) client.setQueryData(keys.deals, moveDeal(before, id, stage, index, todayIso));
      return { before };
    },
    onError: (_err, _vars, context) => {
      if (context?.before) client.setQueryData(keys.deals, context.before);
    },
    onSuccess: (deals) => {
      client.setQueryData(keys.deals, deals);
      void client.invalidateQueries({
        predicate: (q) => q.queryKey[0] !== "impact" && !(q.queryKey.length === 1 && q.queryKey[0] === "deals"),
      });
    },
  });
}
