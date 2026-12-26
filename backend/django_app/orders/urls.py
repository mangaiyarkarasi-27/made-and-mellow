
from django.urls import path

from .views import (
    OrderCreateView,
    OrderListView,
    OrderDetailView,
    ArtisanOrderItemListView,
    ArtisanOrderItemStatusView,
)

urlpatterns = [
    path("", OrderListView.as_view(), name="order-list"),
    path("create/", OrderCreateView.as_view(), name="order-create"),
    path("<int:pk>/", OrderDetailView.as_view(), name="order-detail"),

    # Artisan order management
    path(
        "artisan/",
        ArtisanOrderItemListView.as_view(),
        name="artisan-order-items",
    ),
    path(
        "artisan/items/<int:pk>/status/",
        ArtisanOrderItemStatusView.as_view(),
        name="artisan-order-item-status",
    ),
]
