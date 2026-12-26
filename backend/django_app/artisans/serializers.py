
from rest_framework import serializers
from .models import ArtisanProfile


class ArtisanProfileSerializer(serializers.ModelSerializer):

    class Meta:
        model = ArtisanProfile
        fields = [
            "id",
            "shop_name",
            "craft_type",
            "bio",
            "location",
            "years_of_experience",
            "is_verified",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "is_verified",
            "created_at",
            "updated_at",
        ]
