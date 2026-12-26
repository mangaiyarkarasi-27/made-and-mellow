
from rest_framework import serializers

from .models import Order, OrderItem


class OrderItemSerializer(serializers.ModelSerializer):

    subtotal = serializers.ReadOnlyField()

    class Meta:
        model = OrderItem
        fields = [
            "id",
            "product",
            "product_name",
            "unit_price",
            "quantity",
            "subtotal",
            "status",
        ]
        read_only_fields = fields


class OrderSerializer(serializers.ModelSerializer):

    items = OrderItemSerializer(many=True, read_only=True)

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "customer",
            "full_name",
            "phone_number",
            "address_line",
            "city",
            "state",
            "postal_code",
            "country",
            "status",
            "payment_method",
            "payment_status",
            "total_amount",
            "items",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class OrderCreateSerializer(serializers.Serializer):

    full_name = serializers.CharField(max_length=150)
    phone_number = serializers.CharField(max_length=20)
    address_line = serializers.CharField()
    city = serializers.CharField(max_length=100)
    state = serializers.CharField(max_length=100)
    postal_code = serializers.CharField(max_length=10)
    country = serializers.CharField(
        max_length=100,
        default="India"
    )


class ArtisanOrderItemSerializer(serializers.ModelSerializer):

    order_number = serializers.UUIDField(
        source="order.order_number",
        read_only=True
    )

    created_at = serializers.DateTimeField(
        source="order.created_at",
        read_only=True
    )

    full_name = serializers.CharField(
        source="order.full_name",
        read_only=True
    )

    phone_number = serializers.CharField(
        source="order.phone_number",
        read_only=True
    )

    address_line = serializers.CharField(
        source="order.address_line",
        read_only=True
    )

    city = serializers.CharField(
        source="order.city",
        read_only=True
    )

    state = serializers.CharField(
        source="order.state",
        read_only=True
    )

    postal_code = serializers.CharField(
        source="order.postal_code",
        read_only=True
    )

    country = serializers.CharField(
        source="order.country",
        read_only=True
    )

    payment_method = serializers.CharField(
        source="order.payment_method",
        read_only=True
    )

    payment_status = serializers.CharField(
        source="order.payment_status",
        read_only=True
    )

    subtotal = serializers.ReadOnlyField()

    class Meta:
        model = OrderItem
        fields = [
            "id",
            "order_number",
            "created_at",
            "full_name",
            "phone_number",
            "address_line",
            "city",
            "state",
            "postal_code",
            "country",
            "payment_method",
            "payment_status",
            "product_name",
            "unit_price",
            "quantity",
            "subtotal",
            "status",
        ]
        read_only_fields = fields
