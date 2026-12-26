
from django.contrib import admin
from .models import Product, ProductImage


class ProductImageInline(admin.TabularInline):
    model = ProductImage
    extra = 1


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "artisan",
        "category",
        "price",
        "stock_quantity",
        "is_active",
    )

    list_filter = ("category", "is_active", "is_handmade")

    search_fields = ("name", "artisan__shop_name")

    prepopulated_fields = {"slug": ("name",)}

    inlines = [ProductImageInline]


@admin.register(ProductImage)
class ProductImageAdmin(admin.ModelAdmin):
    list_display = ("product", "alt_text", "is_primary")
