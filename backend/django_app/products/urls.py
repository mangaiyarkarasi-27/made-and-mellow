
from django.urls import path

from .views import (
    ProductListView,
    ArtisanProductListView,
    ProductCreateView,
    ProductDetailView,
    ProductImageUploadView,
    ProductImageUpdateView,
)

urlpatterns = [
    path("", ProductListView.as_view(), name="product-list"),
    path("mine/", ArtisanProductListView.as_view(), name="artisan-product-list"),
    path("create/", ProductCreateView.as_view(), name="product-create"),
    path("images/<int:pk>/", ProductImageUpdateView.as_view(), name="product-image-update"),
    path("<int:pk>/images/", ProductImageUploadView.as_view(), name="product-image-upload"),
    path("<int:pk>/", ProductDetailView.as_view(), name="product-detail"),
]
