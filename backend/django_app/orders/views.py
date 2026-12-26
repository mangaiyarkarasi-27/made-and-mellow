
from django.db import transaction
from django.shortcuts import get_object_or_404

from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError, PermissionDenied
from rest_framework.views import APIView

from cart.models import Cart
from products.models import Product

from .models import Order, OrderItem
from .serializers import (
    OrderSerializer,
    OrderCreateSerializer,
    ArtisanOrderItemSerializer,
)


class OrderCreateView(generics.GenericAPIView):
    serializer_class = OrderCreateSerializer
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request):

        if request.user.role != "CUSTOMER":
            raise PermissionDenied(
                "Only customer accounts can place orders."
            )

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        cart = get_object_or_404(
            Cart.objects.select_for_update(),
            user=request.user
        )

        cart_items = list(
            cart.items.select_related("product").order_by("product_id")
        )

        if not cart_items:
            raise ValidationError({
                "cart": "Your cart is empty."
            })

        product_ids = [item.product_id for item in cart_items]

        locked_products = Product.objects.select_for_update().filter(
            id__in=product_ids
        ).order_by("id")

        products = {
            product.id: product
            for product in locked_products
        }

        total_amount = 0
        order_items_data = []

        # Validate products and stock before creating the order.
        for cart_item in cart_items:

            product = products.get(cart_item.product_id)

            if product is None or not product.is_active:
                raise ValidationError({
                    "product": (
                        f"{cart_item.product.name} "
                        "is no longer available."
                    )
                })

            if cart_item.quantity > product.stock_quantity:
                raise ValidationError({
                    "stock": (
                        f"Only {product.stock_quantity} units of "
                        f"{product.name} are available."
                    )
                })

            subtotal = product.price * cart_item.quantity
            total_amount += subtotal

            order_items_data.append({
                "product": product,
                "product_name": product.name,
                "unit_price": product.price,
                "quantity": cart_item.quantity,
            })

        # Create the main order.
        order = Order.objects.create(
            customer=request.user,
            full_name=serializer.validated_data["full_name"],
            phone_number=serializer.validated_data["phone_number"],
            address_line=serializer.validated_data["address_line"],
            city=serializer.validated_data["city"],
            state=serializer.validated_data["state"],
            postal_code=serializer.validated_data["postal_code"],
            country=serializer.validated_data.get("country", "India"),
            total_amount=total_amount,
        )

        # Create individual order items and deduct stock.
        for item_data in order_items_data:

            product = item_data["product"]
            quantity = item_data["quantity"]

            OrderItem.objects.create(
                order=order,
                product=product,
                product_name=item_data["product_name"],
                unit_price=item_data["unit_price"],
                quantity=quantity,
            )

            product.stock_quantity -= quantity
            product.save(update_fields=["stock_quantity"])

        # Clear cart after successful order creation.
        cart.items.all().delete()

        return Response(
            OrderSerializer(
                order,
                context={"request": request}
            ).data,
            status=status.HTTP_201_CREATED
        )


class OrderListView(generics.ListAPIView):
    serializer_class = OrderSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):

        return (
            Order.objects
            .filter(customer=self.request.user)
            .prefetch_related("items")
            .order_by("-created_at")
        )


class OrderDetailView(generics.RetrieveAPIView):
    serializer_class = OrderSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):

        return (
            Order.objects
            .filter(customer=self.request.user)
            .prefetch_related("items")
        )


class ArtisanOrderItemListView(generics.ListAPIView):
    serializer_class = ArtisanOrderItemSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):

        if self.request.user.role != "ARTISAN":
            raise PermissionDenied(
                "Only artisan accounts can view artisan orders."
            )

        return (
            OrderItem.objects
            .filter(product__artisan__user=self.request.user)
            .select_related(
                "order",
                "product",
                "product__artisan"
            )
            .order_by("-order__created_at", "-id")
        )


class ArtisanOrderItemStatusView(APIView):
    permission_classes = [IsAuthenticated]

    allowed_statuses = {
        OrderItem.FulfilmentStatus.CONFIRMED,
        OrderItem.FulfilmentStatus.PROCESSING,
        OrderItem.FulfilmentStatus.SHIPPED,
        OrderItem.FulfilmentStatus.DELIVERED,
        OrderItem.FulfilmentStatus.CANCELLED,
    }

    def patch(self, request, pk):

        if request.user.role != "ARTISAN":
            raise PermissionDenied(
                "Only artisan accounts can update order items."
            )

        # An artisan can access only their own product's order item.
        item = get_object_or_404(
            OrderItem.objects.select_related(
                "order",
                "product",
                "product__artisan"
            ),
            pk=pk,
            product__artisan__user=request.user,
        )

        next_status = request.data.get("status")

        if next_status not in self.allowed_statuses:
            raise ValidationError({
                "status": (
                    "Choose Confirmed, Processing, Shipped, "
                    "Delivered, or Cancelled."
                )
            })

        if item.status in {
            OrderItem.FulfilmentStatus.DELIVERED,
            OrderItem.FulfilmentStatus.CANCELLED,
        }:
            raise ValidationError({
                "status": "This order item is already in a final state."
            })

        item.status = next_status
        item.save(update_fields=["status"])

        return Response(
            ArtisanOrderItemSerializer(item).data,
            status=status.HTTP_200_OK
        )
