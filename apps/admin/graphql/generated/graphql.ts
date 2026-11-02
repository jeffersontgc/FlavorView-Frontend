/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';
export type CreateCategoryInput = {
  description?: string | null | undefined;
  /** Icon shown next to the name (a Lucide name from the allowed list); null removes it */
  icon?: string | null | undefined;
  /** Active when omitted on creation; left unchanged when omitted on update */
  isActive?: boolean | null | undefined;
  /** Name shown on the menu (e.g. "Entradas") */
  name: string;
  /** Unique within the restaurant; generated from the name when omitted */
  slug?: string | null | undefined;
  /** Position on the menu; after the last category when omitted */
  sortOrder?: number | null | undefined;
};

export type CreateDishInput = {
  /** Category of the owner restaurant the dish goes in */
  categoryUuid: string;
  description?: string | null | undefined;
  /** Main photo; must be one of imageUrls when both are sent (the first one when omitted) */
  imageUrl?: string | null | undefined;
  /** Photo gallery in order (at most 5, no duplicates) */
  imageUrls?: Array<string> | null | undefined;
  /** false marks it as sold out (true when omitted) */
  isAvailable?: boolean | null | undefined;
  /** .glb model (Android and web viewer) */
  modelGlbUrl?: string | null | undefined;
  /** .usdz model (iOS AR Quick Look) */
  modelUsdzUrl?: string | null | undefined;
  name: string;
  /** Options (with their items) created together with the dish */
  options?: Array<CreateDishOptionInput> | null | undefined;
  /** Base price, in the restaurant main currency */
  price: number;
  /** Unique within the category; generated from the name when omitted */
  slug?: string | null | undefined;
  /** After the last dish of the category when omitted */
  sortOrder?: number | null | undefined;
};

export type CreateDishOptionInput = {
  /** false when omitted */
  isRequired?: boolean | null | undefined;
  /** Choices created together with the option */
  items?: Array<CreateDishOptionItemInput> | null | undefined;
  /** 1 when omitted */
  maxSelections?: number | null | undefined;
  /** 0 when omitted (1 when the option is required) */
  minSelections?: number | null | undefined;
  name: string;
  /** After the last option when omitted */
  sortOrder?: number | null | undefined;
};

export type CreateDishOptionItemInput = {
  /** Added to the dish price when chosen, in the main currency (0 when omitted) */
  additionalPrice?: number | null | undefined;
  name: string;
  /** After the last item when omitted */
  sortOrder?: number | null | undefined;
};

export type Currency =
  | 'NIO'
  | 'USD';

export type DishScanStatus =
  | 'APPLIED'
  | 'CAPTURING'
  | 'DISCARDED'
  | 'FAILED'
  | 'OPTIMIZING'
  | 'PROCESSING'
  | 'QUEUED'
  | 'READY'
  | 'UPLOADING';

export type DishesFilterInput = {
  /** Only the dishes of this category */
  categoryUuid?: string | null | undefined;
};

export type MenuTemplate =
  | 'CLASICA'
  | 'CRISTAL'
  | 'FEED'
  | 'FRESCA'
  | 'GALERIA'
  | 'IMPACTO'
  | 'LATERAL'
  | 'MERCADO'
  | 'MOSAICO'
  | 'RETRO';

export type PaginationInput = {
  page?: number;
  take?: number;
};

export type RestaurantStatus =
  | 'ACTIVE'
  | 'INACTIVE';

export type RestaurantWifiInput = {
  /** The network does not broadcast its name */
  hidden?: boolean;
  /** WPA: 8-63 characters. WEP: 5 or 13 characters, or 10 or 26 hex digits. NONE: empty */
  password?: string | null | undefined;
  security?: WifiSecurity;
  /** Network name (1-32 characters); null removes the Wi-Fi */
  ssid?: string | null | undefined;
};

export type RoleValue =
  | 'OWNER'
  | 'ROOT';

export type SignInInput = {
  email: string;
  password: string;
};

export type SubmitDishScanInput = {
  /** Capture coverage in percent (0-100) */
  coverage: number;
  /** Real plate diameter in cm (10-60) */
  plateDiameterCm: number;
};

export type UpdateCategoryInput = {
  description?: string | null | undefined;
  /** Icon shown next to the name (a Lucide name from the allowed list); null removes it */
  icon?: string | null | undefined;
  /** Active when omitted on creation; left unchanged when omitted on update */
  isActive?: boolean | null | undefined;
  /** Name shown on the menu (e.g. "Entradas") */
  name?: string | null | undefined;
  /** Unique within the restaurant; generated from the name when omitted */
  slug?: string | null | undefined;
  /** Position on the menu; after the last category when omitted */
  sortOrder?: number | null | undefined;
};

export type UpdateDishInput = {
  /** Category of the owner restaurant the dish goes in */
  categoryUuid?: string | null | undefined;
  description?: string | null | undefined;
  /** The dish `updatedAt` the edit started from: a dish changed since then is refused (conflict) */
  expectedUpdatedAt?: string | null | undefined;
  /** Main photo; must be one of imageUrls when both are sent (the first one when omitted) */
  imageUrl?: string | null | undefined;
  /** Photo gallery in order (at most 5, no duplicates) */
  imageUrls?: Array<string> | null | undefined;
  /** false marks it as sold out (true when omitted) */
  isAvailable?: boolean | null | undefined;
  /** .glb model (Android and web viewer) */
  modelGlbUrl?: string | null | undefined;
  /** .usdz model (iOS AR Quick Look) */
  modelUsdzUrl?: string | null | undefined;
  name?: string | null | undefined;
  /** Base price, in the restaurant main currency */
  price?: number | null | undefined;
  /** Unique within the category; generated from the name when omitted */
  slug?: string | null | undefined;
  /** After the last dish of the category when omitted */
  sortOrder?: number | null | undefined;
};

export type UpdateDishOptionInput = {
  /** false when omitted */
  isRequired?: boolean | null | undefined;
  /** 1 when omitted */
  maxSelections?: number | null | undefined;
  /** 0 when omitted (1 when the option is required) */
  minSelections?: number | null | undefined;
  name?: string | null | undefined;
  /** After the last option when omitted */
  sortOrder?: number | null | undefined;
};

export type UpdateDishOptionItemInput = {
  /** Added to the dish price when chosen, in the main currency (0 when omitted) */
  additionalPrice?: number | null | undefined;
  name?: string | null | undefined;
  /** After the last item when omitted */
  sortOrder?: number | null | undefined;
};

export type UpdateMyRestaurantInput = {
  address?: string | null | undefined;
  /** Brand accent color, #RRGGBB */
  brandColor?: string | null | undefined;
  city?: string | null | undefined;
  country?: string | null | undefined;
  coverImageUrl?: string | null | undefined;
  /** Currency prices are stored in */
  currency?: Currency | null | undefined;
  /** Units of the main currency per secondary one */
  exchangeRate?: number | null | undefined;
  logoUrl?: string | null | undefined;
  /** Commercial name */
  name?: string | null | undefined;
  phone?: string | null | undefined;
  /** Public menu URL (/menu/{slug}); generated from the name when omitted */
  slug?: string | null | undefined;
  /** Currencies the menu can switch to */
  supportedCurrencies?: Array<Currency> | null | undefined;
  /** Guests Wi-Fi of the table card, sent whole; null (or a null ssid) removes it. Unchanged when omitted */
  wifi?: RestaurantWifiInput | null | undefined;
};

export type WifiSecurity =
  | 'NONE'
  | 'WEP'
  | 'WPA';

export type StartDishScanMutationVariables = Exact<{
  dishUuid: string;
}>;


export type StartDishScanMutation = { startDishScan: { uuid: string, status: DishScanStatus, stage: number, photosCount: number, coverage: number, plateDiameterCm: number, failureReason: string | null, glbUrl: string | null, usdzUrl: string | null, sizeBytes: number | null, submittedAt: string | null, createdAt: string } };

export type SubmitDishScanMutationVariables = Exact<{
  uuid: string;
  args: SubmitDishScanInput;
}>;


export type SubmitDishScanMutation = { submitDishScan: { uuid: string, status: DishScanStatus, stage: number, photosCount: number, coverage: number, plateDiameterCm: number, failureReason: string | null, glbUrl: string | null, usdzUrl: string | null, sizeBytes: number | null, submittedAt: string | null, createdAt: string } };

export type ApplyDishScanMutationVariables = Exact<{
  uuid: string;
}>;


export type ApplyDishScanMutation = { applyDishScan: { uuid: string, status: DishScanStatus, stage: number, photosCount: number, coverage: number, plateDiameterCm: number, failureReason: string | null, glbUrl: string | null, usdzUrl: string | null, sizeBytes: number | null, submittedAt: string | null, createdAt: string } };

export type DiscardDishScanMutationVariables = Exact<{
  uuid: string;
}>;


export type DiscardDishScanMutation = { discardDishScan: { uuid: string, status: DishScanStatus, stage: number, photosCount: number, coverage: number, plateDiameterCm: number, failureReason: string | null, glbUrl: string | null, usdzUrl: string | null, sizeBytes: number | null, submittedAt: string | null, createdAt: string } };

export type CreateCategoryMutationVariables = Exact<{
  args: CreateCategoryInput;
}>;


export type CreateCategoryMutation = { createCategory: { uuid: string | null } };

export type UpdateCategoryMutationVariables = Exact<{
  uuid: string;
  args: UpdateCategoryInput;
}>;


export type UpdateCategoryMutation = { updateCategory: { uuid: string | null } };

export type RemoveCategoryMutationVariables = Exact<{
  uuid: string;
}>;


export type RemoveCategoryMutation = { removeCategory: { uuid: string | null } };

export type CreateDishOptionMutationVariables = Exact<{
  dishUuid: string;
  args: CreateDishOptionInput;
}>;


export type CreateDishOptionMutation = { createDishOption: { uuid: string | null } };

export type UpdateDishOptionMutationVariables = Exact<{
  uuid: string;
  args: UpdateDishOptionInput;
}>;


export type UpdateDishOptionMutation = { updateDishOption: { uuid: string | null } };

export type RemoveDishOptionMutationVariables = Exact<{
  uuid: string;
}>;


export type RemoveDishOptionMutation = { removeDishOption: { uuid: string | null } };

export type CreateDishOptionItemMutationVariables = Exact<{
  optionUuid: string;
  args: CreateDishOptionItemInput;
}>;


export type CreateDishOptionItemMutation = { createDishOptionItem: { uuid: string | null } };

export type UpdateDishOptionItemMutationVariables = Exact<{
  uuid: string;
  args: UpdateDishOptionItemInput;
}>;


export type UpdateDishOptionItemMutation = { updateDishOptionItem: { uuid: string | null } };

export type RemoveDishOptionItemMutationVariables = Exact<{
  uuid: string;
}>;


export type RemoveDishOptionItemMutation = { removeDishOptionItem: { uuid: string | null } };

export type CreateDishMutationVariables = Exact<{
  args: CreateDishInput;
}>;


export type CreateDishMutation = { createDish: { uuid: string | null } };

export type UpdateDishMutationVariables = Exact<{
  uuid: string;
  args: UpdateDishInput;
}>;


export type UpdateDishMutation = { updateDish: { uuid: string | null } };

export type RemoveDishMutationVariables = Exact<{
  uuid: string;
}>;


export type RemoveDishMutation = { removeDish: { uuid: string | null } };

export type UpdateMyMenuTemplateMutationVariables = Exact<{
  template: MenuTemplate;
}>;


export type UpdateMyMenuTemplateMutation = { updateMyMenuTemplate: { menuTemplate: MenuTemplate } };

export type CreateMenuPreviewTokenMutationVariables = Exact<{ [key: string]: never; }>;


export type CreateMenuPreviewTokenMutation = { createMenuPreviewToken: string };

export type RefreshSessionMutationVariables = Exact<{ [key: string]: never; }>;


export type RefreshSessionMutation = { refreshSession: { accessTokenExpiresAt: string } };

export type SignInMutationVariables = Exact<{
  args: SignInInput;
}>;


export type SignInMutation = { signIn: { accessTokenExpiresAt: string, user: { uuid: string, firstName: string, lastName: string, email: string, role: { value: RoleValue } | null } } };

export type SignOutMutationVariables = Exact<{ [key: string]: never; }>;


export type SignOutMutation = { signOut: { status: string } };

export type UpdateMyRestaurantMutationVariables = Exact<{
  args: UpdateMyRestaurantInput;
}>;


export type UpdateMyRestaurantMutation = { updateMyRestaurant: { status: string } };

export type DishScanFieldsFragment = { uuid: string, status: DishScanStatus, stage: number, photosCount: number, coverage: number, plateDiameterCm: number, failureReason: string | null, glbUrl: string | null, usdzUrl: string | null, sizeBytes: number | null, submittedAt: string | null, createdAt: string };

export type MyDishScanQueryVariables = Exact<{
  uuid: string;
}>;


export type MyDishScanQuery = { myDishScan: { uuid: string, status: DishScanStatus, stage: number, photosCount: number, coverage: number, plateDiameterCm: number, failureReason: string | null, glbUrl: string | null, usdzUrl: string | null, sizeBytes: number | null, submittedAt: string | null, createdAt: string } };

export type MyDishScansQueryVariables = Exact<{
  dishUuid: string;
}>;


export type MyDishScansQuery = { myDishScans: Array<{ uuid: string, status: DishScanStatus, stage: number, photosCount: number, coverage: number, plateDiameterCm: number, failureReason: string | null, glbUrl: string | null, usdzUrl: string | null, sizeBytes: number | null, submittedAt: string | null, createdAt: string }> };

export type MyArQuotaQueryVariables = Exact<{ [key: string]: never; }>;


export type MyArQuotaQuery = { myArQuota: { active: boolean, limit: number, used: number, remaining: number } };

export type HomeSummaryQueryVariables = Exact<{ [key: string]: never; }>;


export type HomeSummaryQuery = { myMenuStats: { dishesCount: number, availableDishesCount: number, unavailableDishesCount: number, dishesWithModelCount: number, dishesWithoutImageCount: number, categoriesCount: number, hiddenCategoriesCount: number, recentDishes: Array<{ uuid: string, name: string, imageUrl: string | null, isAvailable: boolean, updatedAt: string, category: { name: string } | null }> }, myRestaurant: { uuid: string, name: string, slug: string, logoUrl: string | null, status: RestaurantStatus, config: { brandColor: string | null, isActive: boolean, exchangeRate: number, currency: Currency, supportedCurrencies: Array<Currency>, arDishesActive: boolean } }, myDishScanNotices: Array<{ scanUuid: string, status: DishScanStatus, stage: number, dishUuid: string, dishName: string, categoryUuid: string, createdAt: string }> };

export type MeQueryVariables = Exact<{ [key: string]: never; }>;


export type MeQuery = { me: { uuid: string, firstName: string, lastName: string, email: string, role: { value: RoleValue } | null } };

export type MenuRestaurantQueryVariables = Exact<{ [key: string]: never; }>;


export type MenuRestaurantQuery = { myRestaurant: { uuid: string, config: { currency: Currency, supportedCurrencies: Array<Currency>, exchangeRate: number, arDishesActive: boolean } } };

export type MenuCategoriesQueryVariables = Exact<{
  pagination?: PaginationInput | null | undefined;
}>;


export type MenuCategoriesQuery = { myCategories: { items: Array<{ uuid: string, name: string, description: string | null, icon: string | null, isActive: boolean, sortOrder: number }>, pageInfo: { lastPage: number } } };

export type MenuDishesQueryVariables = Exact<{
  filter?: DishesFilterInput | null | undefined;
  pagination?: PaginationInput | null | undefined;
}>;


export type MenuDishesQuery = { myDishes: { items: Array<{ uuid: string, name: string, price: number, imageUrl: string | null, modelGlbUrl: string | null, isAvailable: boolean, sortOrder: number, category: { uuid: string } | null, options: Array<{ uuid: string }> | null }>, pageInfo: { lastPage: number } } };

export type MenuDishQueryVariables = Exact<{
  uuid: string;
}>;


export type MenuDishQuery = { myDish: { uuid: string, name: string, slug: string, description: string | null, price: number, imageUrl: string | null, imageUrls: Array<string>, modelGlbUrl: string | null, modelUsdzUrl: string | null, arSlotConsumed: boolean, isAvailable: boolean, sortOrder: number, updatedAt: string, category: { uuid: string } | null, options: Array<{ uuid: string, name: string, isRequired: boolean, minSelections: number, maxSelections: number, sortOrder: number, items: Array<{ uuid: string, name: string, additionalPrice: number, sortOrder: number }> | null }> | null } };

export type MyRestaurantQueryVariables = Exact<{ [key: string]: never; }>;


export type MyRestaurantQuery = { myRestaurant: { uuid: string, name: string, slug: string, logoUrl: string | null, coverImageUrl: string | null, phone: string | null, address: string | null, city: string | null, country: string | null, config: { brandColor: string | null, currency: Currency, supportedCurrencies: Array<Currency>, exchangeRate: number, menuTemplate: MenuTemplate }, wifi: { ssid: string, password: string | null, security: WifiSecurity, hidden: boolean } | null } };

export type ShellRestaurantQueryVariables = Exact<{ [key: string]: never; }>;


export type ShellRestaurantQuery = { myRestaurant: { uuid: string, name: string } };

export const DishScanFieldsFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DishScanFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DishScan"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"stage"}},{"kind":"Field","name":{"kind":"Name","value":"photosCount"}},{"kind":"Field","name":{"kind":"Name","value":"coverage"}},{"kind":"Field","name":{"kind":"Name","value":"plateDiameterCm"}},{"kind":"Field","name":{"kind":"Name","value":"failureReason"}},{"kind":"Field","name":{"kind":"Name","value":"glbUrl"}},{"kind":"Field","name":{"kind":"Name","value":"usdzUrl"}},{"kind":"Field","name":{"kind":"Name","value":"sizeBytes"}},{"kind":"Field","name":{"kind":"Name","value":"submittedAt"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]} as unknown as DocumentNode<DishScanFieldsFragment, unknown>;
export const StartDishScanDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"StartDishScan"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"dishUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"startDishScan"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"dishUuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"dishUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DishScanFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DishScanFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DishScan"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"stage"}},{"kind":"Field","name":{"kind":"Name","value":"photosCount"}},{"kind":"Field","name":{"kind":"Name","value":"coverage"}},{"kind":"Field","name":{"kind":"Name","value":"plateDiameterCm"}},{"kind":"Field","name":{"kind":"Name","value":"failureReason"}},{"kind":"Field","name":{"kind":"Name","value":"glbUrl"}},{"kind":"Field","name":{"kind":"Name","value":"usdzUrl"}},{"kind":"Field","name":{"kind":"Name","value":"sizeBytes"}},{"kind":"Field","name":{"kind":"Name","value":"submittedAt"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]} as unknown as DocumentNode<StartDishScanMutation, StartDishScanMutationVariables>;
export const SubmitDishScanDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SubmitDishScan"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"args"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SubmitDishScanInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"submitDishScan"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}}},{"kind":"Argument","name":{"kind":"Name","value":"args"},"value":{"kind":"Variable","name":{"kind":"Name","value":"args"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DishScanFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DishScanFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DishScan"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"stage"}},{"kind":"Field","name":{"kind":"Name","value":"photosCount"}},{"kind":"Field","name":{"kind":"Name","value":"coverage"}},{"kind":"Field","name":{"kind":"Name","value":"plateDiameterCm"}},{"kind":"Field","name":{"kind":"Name","value":"failureReason"}},{"kind":"Field","name":{"kind":"Name","value":"glbUrl"}},{"kind":"Field","name":{"kind":"Name","value":"usdzUrl"}},{"kind":"Field","name":{"kind":"Name","value":"sizeBytes"}},{"kind":"Field","name":{"kind":"Name","value":"submittedAt"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]} as unknown as DocumentNode<SubmitDishScanMutation, SubmitDishScanMutationVariables>;
export const ApplyDishScanDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ApplyDishScan"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"applyDishScan"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DishScanFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DishScanFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DishScan"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"stage"}},{"kind":"Field","name":{"kind":"Name","value":"photosCount"}},{"kind":"Field","name":{"kind":"Name","value":"coverage"}},{"kind":"Field","name":{"kind":"Name","value":"plateDiameterCm"}},{"kind":"Field","name":{"kind":"Name","value":"failureReason"}},{"kind":"Field","name":{"kind":"Name","value":"glbUrl"}},{"kind":"Field","name":{"kind":"Name","value":"usdzUrl"}},{"kind":"Field","name":{"kind":"Name","value":"sizeBytes"}},{"kind":"Field","name":{"kind":"Name","value":"submittedAt"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]} as unknown as DocumentNode<ApplyDishScanMutation, ApplyDishScanMutationVariables>;
export const DiscardDishScanDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DiscardDishScan"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"discardDishScan"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DishScanFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DishScanFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DishScan"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"stage"}},{"kind":"Field","name":{"kind":"Name","value":"photosCount"}},{"kind":"Field","name":{"kind":"Name","value":"coverage"}},{"kind":"Field","name":{"kind":"Name","value":"plateDiameterCm"}},{"kind":"Field","name":{"kind":"Name","value":"failureReason"}},{"kind":"Field","name":{"kind":"Name","value":"glbUrl"}},{"kind":"Field","name":{"kind":"Name","value":"usdzUrl"}},{"kind":"Field","name":{"kind":"Name","value":"sizeBytes"}},{"kind":"Field","name":{"kind":"Name","value":"submittedAt"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]} as unknown as DocumentNode<DiscardDishScanMutation, DiscardDishScanMutationVariables>;
export const CreateCategoryDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateCategory"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"args"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateCategoryInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createCategory"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"args"},"value":{"kind":"Variable","name":{"kind":"Name","value":"args"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}}]}}]}}]} as unknown as DocumentNode<CreateCategoryMutation, CreateCategoryMutationVariables>;
export const UpdateCategoryDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateCategory"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"args"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateCategoryInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateCategory"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}}},{"kind":"Argument","name":{"kind":"Name","value":"args"},"value":{"kind":"Variable","name":{"kind":"Name","value":"args"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}}]}}]}}]} as unknown as DocumentNode<UpdateCategoryMutation, UpdateCategoryMutationVariables>;
export const RemoveCategoryDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RemoveCategory"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"removeCategory"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}}]}}]}}]} as unknown as DocumentNode<RemoveCategoryMutation, RemoveCategoryMutationVariables>;
export const CreateDishOptionDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateDishOption"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"dishUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"args"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateDishOptionInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createDishOption"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"dishUuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"dishUuid"}}},{"kind":"Argument","name":{"kind":"Name","value":"args"},"value":{"kind":"Variable","name":{"kind":"Name","value":"args"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}}]}}]}}]} as unknown as DocumentNode<CreateDishOptionMutation, CreateDishOptionMutationVariables>;
export const UpdateDishOptionDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateDishOption"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"args"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateDishOptionInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateDishOption"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}}},{"kind":"Argument","name":{"kind":"Name","value":"args"},"value":{"kind":"Variable","name":{"kind":"Name","value":"args"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}}]}}]}}]} as unknown as DocumentNode<UpdateDishOptionMutation, UpdateDishOptionMutationVariables>;
export const RemoveDishOptionDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RemoveDishOption"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"removeDishOption"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}}]}}]}}]} as unknown as DocumentNode<RemoveDishOptionMutation, RemoveDishOptionMutationVariables>;
export const CreateDishOptionItemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateDishOptionItem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"optionUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"args"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateDishOptionItemInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createDishOptionItem"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"optionUuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"optionUuid"}}},{"kind":"Argument","name":{"kind":"Name","value":"args"},"value":{"kind":"Variable","name":{"kind":"Name","value":"args"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}}]}}]}}]} as unknown as DocumentNode<CreateDishOptionItemMutation, CreateDishOptionItemMutationVariables>;
export const UpdateDishOptionItemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateDishOptionItem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"args"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateDishOptionItemInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateDishOptionItem"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}}},{"kind":"Argument","name":{"kind":"Name","value":"args"},"value":{"kind":"Variable","name":{"kind":"Name","value":"args"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}}]}}]}}]} as unknown as DocumentNode<UpdateDishOptionItemMutation, UpdateDishOptionItemMutationVariables>;
export const RemoveDishOptionItemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RemoveDishOptionItem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"removeDishOptionItem"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}}]}}]}}]} as unknown as DocumentNode<RemoveDishOptionItemMutation, RemoveDishOptionItemMutationVariables>;
export const CreateDishDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateDish"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"args"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateDishInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createDish"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"args"},"value":{"kind":"Variable","name":{"kind":"Name","value":"args"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}}]}}]}}]} as unknown as DocumentNode<CreateDishMutation, CreateDishMutationVariables>;
export const UpdateDishDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateDish"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"args"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateDishInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateDish"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}}},{"kind":"Argument","name":{"kind":"Name","value":"args"},"value":{"kind":"Variable","name":{"kind":"Name","value":"args"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}}]}}]}}]} as unknown as DocumentNode<UpdateDishMutation, UpdateDishMutationVariables>;
export const RemoveDishDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RemoveDish"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"removeDish"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}}]}}]}}]} as unknown as DocumentNode<RemoveDishMutation, RemoveDishMutationVariables>;
export const UpdateMyMenuTemplateDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateMyMenuTemplate"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"template"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"MenuTemplate"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateMyMenuTemplate"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"template"},"value":{"kind":"Variable","name":{"kind":"Name","value":"template"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"menuTemplate"}}]}}]}}]} as unknown as DocumentNode<UpdateMyMenuTemplateMutation, UpdateMyMenuTemplateMutationVariables>;
export const CreateMenuPreviewTokenDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateMenuPreviewToken"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createMenuPreviewToken"}}]}}]} as unknown as DocumentNode<CreateMenuPreviewTokenMutation, CreateMenuPreviewTokenMutationVariables>;
export const RefreshSessionDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RefreshSession"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"refreshSession"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"accessTokenExpiresAt"}}]}}]}}]} as unknown as DocumentNode<RefreshSessionMutation, RefreshSessionMutationVariables>;
export const SignInDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SignIn"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"args"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"SignInInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"signIn"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"args"},"value":{"kind":"Variable","name":{"kind":"Name","value":"args"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"accessTokenExpiresAt"}},{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"role"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"value"}}]}}]}}]}}]}}]} as unknown as DocumentNode<SignInMutation, SignInMutationVariables>;
export const SignOutDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SignOut"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"signOut"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]}}]} as unknown as DocumentNode<SignOutMutation, SignOutMutationVariables>;
export const UpdateMyRestaurantDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateMyRestaurant"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"args"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateMyRestaurantInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateMyRestaurant"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"args"},"value":{"kind":"Variable","name":{"kind":"Name","value":"args"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]}}]} as unknown as DocumentNode<UpdateMyRestaurantMutation, UpdateMyRestaurantMutationVariables>;
export const MyDishScanDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MyDishScan"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myDishScan"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DishScanFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DishScanFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DishScan"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"stage"}},{"kind":"Field","name":{"kind":"Name","value":"photosCount"}},{"kind":"Field","name":{"kind":"Name","value":"coverage"}},{"kind":"Field","name":{"kind":"Name","value":"plateDiameterCm"}},{"kind":"Field","name":{"kind":"Name","value":"failureReason"}},{"kind":"Field","name":{"kind":"Name","value":"glbUrl"}},{"kind":"Field","name":{"kind":"Name","value":"usdzUrl"}},{"kind":"Field","name":{"kind":"Name","value":"sizeBytes"}},{"kind":"Field","name":{"kind":"Name","value":"submittedAt"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]} as unknown as DocumentNode<MyDishScanQuery, MyDishScanQueryVariables>;
export const MyDishScansDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MyDishScans"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"dishUuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myDishScans"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"dishUuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"dishUuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DishScanFields"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DishScanFields"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DishScan"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"stage"}},{"kind":"Field","name":{"kind":"Name","value":"photosCount"}},{"kind":"Field","name":{"kind":"Name","value":"coverage"}},{"kind":"Field","name":{"kind":"Name","value":"plateDiameterCm"}},{"kind":"Field","name":{"kind":"Name","value":"failureReason"}},{"kind":"Field","name":{"kind":"Name","value":"glbUrl"}},{"kind":"Field","name":{"kind":"Name","value":"usdzUrl"}},{"kind":"Field","name":{"kind":"Name","value":"sizeBytes"}},{"kind":"Field","name":{"kind":"Name","value":"submittedAt"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]} as unknown as DocumentNode<MyDishScansQuery, MyDishScansQueryVariables>;
export const MyArQuotaDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MyArQuota"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myArQuota"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"active"}},{"kind":"Field","name":{"kind":"Name","value":"limit"}},{"kind":"Field","name":{"kind":"Name","value":"used"}},{"kind":"Field","name":{"kind":"Name","value":"remaining"}}]}}]}}]} as unknown as DocumentNode<MyArQuotaQuery, MyArQuotaQueryVariables>;
export const HomeSummaryDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"HomeSummary"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myMenuStats"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"dishesCount"}},{"kind":"Field","name":{"kind":"Name","value":"availableDishesCount"}},{"kind":"Field","name":{"kind":"Name","value":"unavailableDishesCount"}},{"kind":"Field","name":{"kind":"Name","value":"dishesWithModelCount"}},{"kind":"Field","name":{"kind":"Name","value":"dishesWithoutImageCount"}},{"kind":"Field","name":{"kind":"Name","value":"categoriesCount"}},{"kind":"Field","name":{"kind":"Name","value":"hiddenCategoriesCount"}},{"kind":"Field","name":{"kind":"Name","value":"recentDishes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"isAvailable"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"category"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"myRestaurant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"logoUrl"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"config"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"brandColor"}},{"kind":"Field","name":{"kind":"Name","value":"isActive"}},{"kind":"Field","name":{"kind":"Name","value":"exchangeRate"}},{"kind":"Field","name":{"kind":"Name","value":"currency"}},{"kind":"Field","name":{"kind":"Name","value":"supportedCurrencies"}},{"kind":"Field","name":{"kind":"Name","value":"arDishesActive"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"myDishScanNotices"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"scanUuid"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"stage"}},{"kind":"Field","name":{"kind":"Name","value":"dishUuid"}},{"kind":"Field","name":{"kind":"Name","value":"dishName"}},{"kind":"Field","name":{"kind":"Name","value":"categoryUuid"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]}}]} as unknown as DocumentNode<HomeSummaryQuery, HomeSummaryQueryVariables>;
export const MeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"Me"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"me"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"firstName"}},{"kind":"Field","name":{"kind":"Name","value":"lastName"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"role"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"value"}}]}}]}}]}}]} as unknown as DocumentNode<MeQuery, MeQueryVariables>;
export const MenuRestaurantDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MenuRestaurant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myRestaurant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"config"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"currency"}},{"kind":"Field","name":{"kind":"Name","value":"supportedCurrencies"}},{"kind":"Field","name":{"kind":"Name","value":"exchangeRate"}},{"kind":"Field","name":{"kind":"Name","value":"arDishesActive"}}]}}]}}]}}]} as unknown as DocumentNode<MenuRestaurantQuery, MenuRestaurantQueryVariables>;
export const MenuCategoriesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MenuCategories"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"pagination"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"PaginationInput"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myCategories"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pagination"},"value":{"kind":"Variable","name":{"kind":"Name","value":"pagination"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"description"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"Field","name":{"kind":"Name","value":"isActive"}},{"kind":"Field","name":{"kind":"Name","value":"sortOrder"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"lastPage"}}]}}]}}]}}]} as unknown as DocumentNode<MenuCategoriesQuery, MenuCategoriesQueryVariables>;
export const MenuDishesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MenuDishes"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"filter"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"DishesFilterInput"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"pagination"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"PaginationInput"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myDishes"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"filter"},"value":{"kind":"Variable","name":{"kind":"Name","value":"filter"}}},{"kind":"Argument","name":{"kind":"Name","value":"pagination"},"value":{"kind":"Variable","name":{"kind":"Name","value":"pagination"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"price"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"modelGlbUrl"}},{"kind":"Field","name":{"kind":"Name","value":"isAvailable"}},{"kind":"Field","name":{"kind":"Name","value":"sortOrder"}},{"kind":"Field","name":{"kind":"Name","value":"category"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}}]}},{"kind":"Field","name":{"kind":"Name","value":"options"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"lastPage"}}]}}]}}]}}]} as unknown as DocumentNode<MenuDishesQuery, MenuDishesQueryVariables>;
export const MenuDishDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MenuDish"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myDish"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"uuid"},"value":{"kind":"Variable","name":{"kind":"Name","value":"uuid"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"description"}},{"kind":"Field","name":{"kind":"Name","value":"price"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrls"}},{"kind":"Field","name":{"kind":"Name","value":"modelGlbUrl"}},{"kind":"Field","name":{"kind":"Name","value":"modelUsdzUrl"}},{"kind":"Field","name":{"kind":"Name","value":"arSlotConsumed"}},{"kind":"Field","name":{"kind":"Name","value":"isAvailable"}},{"kind":"Field","name":{"kind":"Name","value":"sortOrder"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"category"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}}]}},{"kind":"Field","name":{"kind":"Name","value":"options"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"isRequired"}},{"kind":"Field","name":{"kind":"Name","value":"minSelections"}},{"kind":"Field","name":{"kind":"Name","value":"maxSelections"}},{"kind":"Field","name":{"kind":"Name","value":"sortOrder"}},{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"additionalPrice"}},{"kind":"Field","name":{"kind":"Name","value":"sortOrder"}}]}}]}}]}}]}}]} as unknown as DocumentNode<MenuDishQuery, MenuDishQueryVariables>;
export const MyRestaurantDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"MyRestaurant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myRestaurant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"logoUrl"}},{"kind":"Field","name":{"kind":"Name","value":"coverImageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"phone"}},{"kind":"Field","name":{"kind":"Name","value":"address"}},{"kind":"Field","name":{"kind":"Name","value":"city"}},{"kind":"Field","name":{"kind":"Name","value":"country"}},{"kind":"Field","name":{"kind":"Name","value":"config"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"brandColor"}},{"kind":"Field","name":{"kind":"Name","value":"currency"}},{"kind":"Field","name":{"kind":"Name","value":"supportedCurrencies"}},{"kind":"Field","name":{"kind":"Name","value":"exchangeRate"}},{"kind":"Field","name":{"kind":"Name","value":"menuTemplate"}}]}},{"kind":"Field","name":{"kind":"Name","value":"wifi"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"ssid"}},{"kind":"Field","name":{"kind":"Name","value":"password"}},{"kind":"Field","name":{"kind":"Name","value":"security"}},{"kind":"Field","name":{"kind":"Name","value":"hidden"}}]}}]}}]}}]} as unknown as DocumentNode<MyRestaurantQuery, MyRestaurantQueryVariables>;
export const ShellRestaurantDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ShellRestaurant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myRestaurant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"uuid"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}}]} as unknown as DocumentNode<ShellRestaurantQuery, ShellRestaurantQueryVariables>;