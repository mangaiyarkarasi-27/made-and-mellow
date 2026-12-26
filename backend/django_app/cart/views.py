
from django.shortcuts import get_object_or_404
from django.db import transaction

from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError

from products.models import Product
from .models import Cart, CartItem
from .serializers import CartSerializer, CartItemSerializer


class CartDetailView(generics.RetrieveAPIView):
    serializer_class = CartSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        cart, created = Cart.objects.get_or_create(
            user=self.request.user
        )
        return cart


class AddToCartView(generics.GenericAPIView):
    serializer_class = CartItemSerializer
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request):
        product_id = request.data.get("product")
        quantity = request.data.get("quantity", 1)

        if not product_id:
            raise ValidationError({
                "product": "Product ID is required."
            })

        try:
            quantity = int(quantity)
        except (TypeError, ValueError):
            raise ValidationError({
                "quantity": "Enter a valid quantity."
            })

        if quantity < 1:
            raise ValidationError({
                "quantity": "Quantity must be at least 1."
            })

        product = get_object_or_404(
            Product,
            pk=product_id,
            is_active=True
        )

        if quantity > product.stock_quantity:
            raise ValidationError({
                "quantity": "Requested quantity exceeds available stock."
            })

        cart, created = Cart.objects.get_or_create(
            user=request.user
        )

        cart_item, item_created = CartItem.objects.get_or_create(
            cart=cart,
            product=product,
            defaults={"quantity": quantity}
        )

        if not item_created:
            new_quantity = cart_item.quantity + quantity

            if new_quantity > product.stock_quantity:
                raise ValidationError({
                    "quantity": "Requested quantity exceeds available stock."
                })

            cart_item.quantity = new_quantity
            cart_item.save(update_fields=["quantity"])

        serializer = CartItemSerializer(
            cart_item,
            context={"request": request}
        )

        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED
        )


class UpdateCartItemView(generics.UpdateAPIView):
    serializer_class = CartItemSerializer
    permission_classes = [IsAuthenticated]
    http_method_names = ["put", "patch", "head", "options"]

    def get_queryset(self):
        return CartItem.objects.filter(
            cart__user=self.request.user,
            product__is_active=True
        )

    def perform_update(self, serializer):
        quantity = serializer.validated_data.get(
            "quantity",
            serializer.instance.quantity
        )

        product = serializer.instance.product

        if quantity > product.stock_quantity:
            raise ValidationError({
                "quantity": "Requested quantity exceeds available stock."
            })

        serializer.save()


class RemoveCartItemView(generics.DestroyAPIView):
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return CartItem.objects.filter(
            cart__user=self.request.user
        )


class ClearCartView(generics.GenericAPIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request):
        cart = Cart.objects.filter(
            user=request.user
        ).first()

        if cart:
            cart.items.all().delete()

        return Response(
            {"message": "Cart cleared successfully."},
            status=status.HTTP_200_OK
        )
