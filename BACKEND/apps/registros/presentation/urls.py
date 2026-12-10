from django.urls import path

from apps.registros.presentation.views.borrador_views import BorradorRegistroView

app_name = 'registros'

urlpatterns = [
    path('borrador/<str:tipo>/', BorradorRegistroView.as_view(), name='borrador'),
]
