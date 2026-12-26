
from django.shortcuts import get_object_or_404

from rest_framework import generics
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import PermissionDenied

from .models import ArtisanProfile
from .serializers import ArtisanProfileSerializer


class ArtisanProfileCreateView(generics.CreateAPIView):
    serializer_class = ArtisanProfileSerializer
    permission_classes = [IsAuthenticated]

    def perform_create(self, serializer):
        if self.request.user.role != "ARTISAN":
            raise PermissionDenied(
                "Only artisan accounts can create artisan profiles."
            )

        serializer.save(user=self.request.user)


class ArtisanProfileDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = ArtisanProfileSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        if self.request.user.role != "ARTISAN":
            raise PermissionDenied(
                "Only artisan accounts can access artisan profiles."
            )

        return get_object_or_404(
            ArtisanProfile,
            user=self.request.user
        )
