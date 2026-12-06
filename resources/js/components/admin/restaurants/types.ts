export type RestaurantPublicationStatus = 'draft' | 'published' | 'archived';

export type DirectoryRestaurant = {
    id: number;
    name: string;
    city: string;
    publication_status: RestaurantPublicationStatus;
    cover_photo_url: string | null;
    publication_url?: string | null;
    effective_halal_status?:
        | 'unknown'
        | 'verified_certification'
        | 'certificate_provided'
        | 'self_declared';
};

export type RestaurantDirectoryFilters = {
    search: string;
    status: RestaurantPublicationStatus | null;
};

export type PaginatedRestaurants = {
    data: DirectoryRestaurant[];
    total: number;
    current_page: number;
    last_page: number;
    per_page: number;
    from: number | null;
    to: number | null;
    prev_page_url: string | null;
    next_page_url: string | null;
};

export type RestaurantDirectoryStats = {
    totalRestaurants: number;
    draftRestaurants: number;
    publishedRestaurants: number;
    archivedRestaurants: number;
};

export type RestaurantDirectoryProps = {
    canReviewReports?: boolean;
    restaurants: PaginatedRestaurants;
    filters: RestaurantDirectoryFilters;
    stats: RestaurantDirectoryStats;
};

export type RestaurantFilterPhase = 'idle' | 'debouncing' | 'loading' | 'error';
