
from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import path, include

from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)


urlpatterns = [
    # Admin
    path("admin/", admin.site.urls),

    # Accounts API
    path("api/accounts/", include("accounts.urls")),

    # Artisans API
    path("api/artisans/", include("artisans.urls")),

    # Products API
    path("api/products/", include("products.urls")),

    # Cart API
    path("api/cart/", include("cart.urls")),

    # Orders API
    path("api/orders/", include("orders.urls")),

    # JWT Authentication
    path(
        "api/token/",
        TokenObtainPairView.as_view(),
        name="token_obtain_pair"
    ),

    path(
        "api/token/refresh/",
        TokenRefreshView.as_view(),
        name="token_refresh"
    ),
]


# Serve uploaded media files during development only
if settings.DEBUG:
    urlpatterns += static(
        settings.MEDIA_URL,
        document_root=settings.MEDIA_ROOT
    )
