export type ObservationStatus = "Open" | "In Progress" | "Closed" | "Overdue" | "Cancelled";

export interface Observation {
  id: string;
  reportNumber: number;
  projectName: string;
  observationType: string;
  observationTypeOther?: string;
  observationDetails: string;
  classification: string;
  riskRating: string;
  /** Photos stored inside the row (older records). NOT in the list download —
   *  call loadInlinePhotos([id]) first; photoCount / closeOutPhotoCount say how
   *  many there are. New photos live in the observation_photos table. */
  observationPhotos: string[];
  closeOutPhotos: string[];
  photoCount?: number;
  closeOutPhotoCount?: number;
  /** True once observationPhotos / closeOutPhotos hold the row's real photos. */
  photosLoaded?: boolean;
  closeOutDetails: string;
  status: ObservationStatus;
  inspectedBy: string;
  createdAt: string;
  updatedAt: string;
}
