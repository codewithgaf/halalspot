export type DiscoveryFilters = {
    q: string;
    locality: string;
    category: number | null;
    cuisine: number | null;
    halal:
        | 'verified_certification'
        | 'certificate_provided'
        | 'self_declared'
        | null;
};
export type DiscoveryPagination = {
    current_page: number;
    last_page: number;
    per_page: number;
    from: number | null;
    to: number | null;
    total: number;
    prev_page_url: string | null;
    next_page_url: string | null;
};
