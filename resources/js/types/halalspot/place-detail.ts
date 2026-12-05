export type PlaceDetail = {
    id: string;
    name: string;
    slug: string;
    description: string;
    address: string | null;
    city: string;
    province: string | null;
    countryCode: string | null;
    latitude: string | null;
    longitude: string | null;
    imageUrl: string | null;
    reportsEnabled?: boolean;
    photos?: { id: number; url: string }[];
    category?: string | null;
    cuisines?: string[];
    halalStatus?: 'verified_certification' | 'self_declared';
    evidenceSummary?: {
        issuer: string | null;
        validUntil: string;
        reviewedOn: string;
        reassessBy: string;
    };
};
