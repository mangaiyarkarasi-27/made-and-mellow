
from django.urls import path

from .views import (
    ArtisanProfileCreateView,
    ArtisanProfileDetailView,
)

urlpatterns = [
    path("profile/", ArtisanProfileCreateView.as_view(), name="artisan-profile-create"),
    path("profile/me/", ArtisanProfileDetailView.as_view(), name="artisan-profile-me"),
]
