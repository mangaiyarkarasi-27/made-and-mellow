
from django.db.models import Q
from django.shortcuts import get_object_or_404

from rest_framework import generics
from rest_framework.permissions import AllowAny, BasePermission, IsAuthenticated
from rest_framework.exceptions import PermissionDenied
from rest_framework.parsers import MultiPartParser, FormParser

from .models import Product, ProductImage
from .serializers import ProductSerializer, ProductImageSerializer


class IsArtisanOwnerOrReadOnly(BasePermission):
    """
    Anyone can view products.
    Only artisan owners can modify their products.
    """

    def has_permission(self, request, view):
        if request.method in ("GET", "HEAD", "OPTIONS"):
            return True

        return (
            request.user
            and request.user.is_authenticated
            and request.user.role == "ARTISAN"
        )

    def has_object_permission(self, request, view, obj):
        if request.method in ("GET", "HEAD", "OPTIONS"):
            return True

        return obj.artisan.user == request.user


class ProductListView(generics.ListAPIView):
    serializer_class = ProductSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        return (
            Product.objects
            .filter(is_active=True)
            .select_related("artisan")
            .prefetch_related("images")
        )


class ArtisanProductListView(generics.ListAPIView):
    """
    Return all products belonging to the logged-in artisan,
    including inactive products.
    """

    serializer_class = ProductSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        if user.role != "ARTISAN":
            raise PermissionDenied(
                "Only artisan accounts can access their products."
            )

        if not hasattr(user, "artisan_profile"):
            raise PermissionDenied(
                "Create an artisan profile before managing products."
            )

        return (
            Product.objects
            .filter(artisan__user=user)
            .select_related("artisan")
            .prefetch_related("images")
            .order_by("-created_at")
        )


class ProductCreateView(generics.CreateAPIView):
    serializer_class = ProductSerializer
    permission_classes = [IsArtisanOwnerOrReadOnly]

    def perform_create(self, serializer):
        if not hasattr(self.request.user, "artisan_profile"):
            raise PermissionDenied(
                "Create an artisan profile before adding products."
            )

        serializer.save(artisan=self.request.user.artisan_profile)


class ProductDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ProductSerializer
    permission_classes = [IsArtisanOwnerOrReadOnly]

    def get_queryset(self):
        queryset = Product.objects.select_related(
            "artisan"
        ).prefetch_related("images")

        if self.request.user.is_authenticated:
            return queryset.filter(
                Q(is_active=True) |
                Q(artisan__user=self.request.user)
            )

        return queryset.filter(is_active=True)


class ProductImageUploadView(generics.CreateAPIView):
    serializer_class = ProductImageSerializer
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def perform_create(self, serializer):
        user = self.request.user

        if user.role != "ARTISAN":
            raise PermissionDenied(
                "Only artisans can upload product images."
            )

        product = get_object_or_404(
            Product,
            pk=self.kwargs["pk"],
            artisan__user=user
        )

        image = serializer.save(product=product)

        if image.is_primary:
            ProductImage.objects.filter(
                product=product,
                is_primary=True
            ).exclude(pk=image.pk).update(is_primary=False)

        elif not product.images.filter(is_primary=True).exists():
            image.is_primary = True
            image.save(update_fields=["is_primary"])


class ProductImageUpdateView(generics.UpdateAPIView):
    serializer_class = ProductImageSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        if self.request.user.role != "ARTISAN":
            return ProductImage.objects.none()

        return ProductImage.objects.filter(
            product__artisan__user=self.request.user
        )

    def perform_update(self, serializer):
        image = serializer.save()

        if image.is_primary:
            ProductImage.objects.filter(
                product=image.product,
                is_primary=True
            ).exclude(pk=image.pk).update(is_primary=False)
