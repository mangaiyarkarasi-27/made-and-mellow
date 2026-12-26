
from rest_framework import serializers

from .models import Product, ProductImage


class ProductImageSerializer(serializers.ModelSerializer):

    class Meta:
        model = ProductImage
        fields = [
            "id",
            "image",
            "alt_text",
            "is_primary",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]


class ProductSerializer(serializers.ModelSerializer):

    artisan_name = serializers.CharField(
        source="artisan.shop_name",
        read_only=True
    )

    images = ProductImageSerializer(
        many=True,
        read_only=True
    )

    class Meta:
        model = Product
        fields = [
            "id",
            "artisan",
            "artisan_name",
            "name",
            "slug",
            "description",
            "category",
            "price",
            "stock_quantity",
            "is_handmade",
            "is_customizable",
            "is_active",
            "images",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "artisan",
            "artisan_name",
            "created_at",
            "updated_at",
        ]

    def validate_price(self, value):
        if value <= 0:
            raise serializers.ValidationError(
                "Product price must be greater than zero."
            )
        return value

    def validate_stock_quantity(self, value):
        if value < 0:
            raise serializers.ValidationError(
                "Stock quantity cannot be negative."
            )
        return value
