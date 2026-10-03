export type StoreType = 'RESTAURANT' | 'MARKET' | 'GROCERY' | 'MEAT_SHOP' | 'FISH_MARKET'
export type OrderChannel = 'FOOD' | 'MARKET'
export type ProductType = 'PREPARED_FOOD' | 'VEGETABLE' | 'FRUIT' | 'FISH' | 'MEAT' | 'GROCERY' | 'BEVERAGE' | 'DAIRY'
export type UnitType = 'PIECE' | 'GRAM' | 'KILOGRAM' | 'MILLILITRE' | 'LITRE' | 'PACKET' | 'BOX' | 'DOZEN' | 'PORTION'
export type StoreOperationalStatus = 'OPEN' | 'CLOSED' | 'TEMPORARILY_UNAVAILABLE'

export interface Store {
  id: number; code: string; name: string; type: StoreType; orderChannel: OrderChannel
  description: string | null; imageUrl: string | null; active: boolean; acceptingOrders: boolean
  minimumOrderAmount: number; deliveryFee: number; freeDeliveryThreshold?: number | null; handlingFee: number
  estimatedPreparationMinutes: number; createdAt: string; updatedAt: string
  currency?: string; operationalStatus?: StoreOperationalStatus
  pickupAddress?: string | null; pickupLatitude?: string | null; pickupLongitude?: string | null
}
export type StoreRequest = Omit<Store, 'id' | 'orderChannel' | 'createdAt' | 'updatedAt'>

export interface Category {
  id: number; storeId: number; storeName: string; orderChannel: OrderChannel
  name: string; description: string | null; imageUrl: string | null
  displayOrder: number; active: boolean; createdAt: string; updatedAt: string
}
export type CategoryRequest = Pick<Category, 'name' | 'description' | 'imageUrl' | 'displayOrder' | 'active'>

export interface Product {
  id: number; name: string; description: string | null; price: number; stock: number
  createdAt: string; updatedAt: string; active: boolean; storeId: number; storeName: string
  orderChannel: OrderChannel; categoryId: number; categoryName: string; productType: ProductType
  imageUrl: string | null; available: boolean; customizable: boolean
  defaultVariantId: number; variants: ProductVariant[]
}
export interface ProductCreateRequest {
  name: string; description: string | null; price: string; stock: number
  storeId: number; categoryId: number; productType: ProductType; imageUrl: string | null
  available: boolean; customizable: boolean
}
export type ProductUpdateRequest = Omit<ProductCreateRequest, 'stock'>

export interface ProductVariant {
  id: number; productId: number; name: string; sku: string; quantityValue: number
  unitType: UnitType; price: number; stock: number; defaultVariant: boolean
  active: boolean; available: boolean; createdAt: string; updatedAt: string
  version?: number
}
export interface ProductVariantRequest {
  name: string; sku: string; quantityValue: string; unitType: UnitType; price: string
  stock: number; defaultVariant: boolean; active: boolean; available: boolean
}

export interface ListParams { page?: number; size?: number; sort?: string; search?: string }
export interface StoreFilters extends ListParams { active?: boolean; acceptingOrders?: boolean; type?: StoreType; channel?: OrderChannel }
export interface CategoryFilters extends ListParams { storeId?: number; active?: boolean }
export interface ProductFilters extends ListParams { storeId?: number; categoryId?: number; productType?: ProductType; active?: boolean; available?: boolean; lowStock?: boolean }
