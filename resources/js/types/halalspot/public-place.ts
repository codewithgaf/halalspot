export type PublicPlace = {
    id: string;
    name: string;
    slug: string;
    city: string;
    description: string;
    imageUrl: string | null;
    halalStatus?:
        | 'verified_certification'
        | 'certificate_provided'
        | 'self_declared';
};
