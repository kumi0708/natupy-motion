#pragma once
#include "ProceduralMeshComponent.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "Components/PointLightComponent.h"
#include "Materials/MaterialInterface.h"
#include "Jersey.h"

struct FChestView
{
 UProceduralMeshComponent* Mesh=nullptr;
 TUniquePtr<FJersey> Cloth;
 ACameraActor* Camera=nullptr;
 void Init(UWorld* World,APlayerController* PC)
 {
  Camera=World->SpawnActor<ACameraActor>(FVector(-155,-12,1),FRotator::ZeroRotator);
  auto* Lens=Camera->GetCameraComponent();
  Lens->bConstrainAspectRatio=false;
  Lens->SetFieldOfView(30);
  auto& PP=Lens->PostProcessSettings;
  PP.bOverride_AutoExposureMethod=true;
  PP.AutoExposureMethod=AEM_Manual;
  PP.bOverride_AutoExposureApplyPhysicalCameraExposure=true;
  PP.AutoExposureApplyPhysicalCameraExposure=false;
  PP.bOverride_AutoExposureBias=true;
  PP.AutoExposureBias=0;
  PC->SetViewTarget(Camera);
  auto* Rig=World->SpawnActor<AActor>();
  Mesh=NewObject<UProceduralMeshComponent>(Rig);
  Rig->SetRootComponent(Mesh);
  Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
  Mesh->RegisterComponent();
  Mesh->SetMaterial(0,LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Studio/M_Weave.M_Weave")));
  auto Light=[&](FVector P,FLinearColor Color,float Intensity){
   auto* L=NewObject<UPointLightComponent>(Rig);
   L->SetMobility(EComponentMobility::Movable);
   L->SetWorldLocation(P);
   L->SetLightColor(Color);
   L->bUseInverseSquaredFalloff=false;
   L->SetAttenuationRadius(100);
   L->SetIntensity(Intensity);
   L->SetCastShadows(false);
   L->RegisterComponent();
  };
  Light({-28,-19,21},{1,.89f,.77f},11);
  Light({-26,-8,-18},{.75f,.89f,1},3.8f);
  Light({-23,25,13},{.55f,.8f,1},7);
  Light({8,22,16},{.3f,1,1},8);
 }
 void Update(const double* Rest,const double* D,double Dt,double Angle,double Zoom,double Aspect)
 {
  constexpr int W=144,H=100;
  const double Span=80*FMath::Max(1.,Aspect*.6)/Zoom;
  Camera->GetCameraComponent()->SetFieldOfView(2*FMath::RadiansToDegrees(atan(Span/310)));
  Camera->SetActorLocation(FVector(-155,-12./Zoom,1));
  TArray<FVector> V,N;
  TArray<FVector2D> UV;
  TArray<FLinearColor> Paint;
  TArray<int32> Tri;
  const bool First=!Mesh->GetNumSections();
  for(int j=0;j<=H;j++) for(int i=0;i<W;i++)
  {
   double t=double(j)/H,a=(double(i)/W-.5)*2*UE_DOUBLE_PI;
   double x=(.128+.031*t+.011*sin(UE_DOUBLE_PI*t))*sin(a),y=-.117+.254*t,z=.09*cos(a)-.044;
   const double center=.069;
   const double r=FMath::Square((sqrt(x*x+.000025)-center)/.065)+FMath::Square((y-.008)/.065);
   const double dome=exp(-1.28*r);
   double front=FMath::SmoothStep(.04,.8,cos(a));
   double fade=front*FMath::SmoothStep(0.,.24,t)*FMath::SmoothStep(0.,.24,1-t);
   FVector Delta(0);
   double weight=0,depth=0;
   if(fade>0)
   {
    for(int k=0;k<114;k+=3)
    {
     double w=exp(-650*(FMath::Square(x-Rest[k])+FMath::Square(y-Rest[k+1])));
     weight+=w;
     depth+=w*Rest[k+2];
     Delta+=FVector(D[k],D[k+1],D[k+2])*w;
    }
    const double mix=fade/(weight+.42);
    const double lift=FMath::Max(.025,Rest[44]-.042);
    z+=.32*mix*(depth-weight*z)+fade*lift*.83*dome;
    z-=.009*fade*exp(-FMath::Square(x/.019)-FMath::Square(y/.065));
    Delta*=mix;
   }
   const double band=FMath::SmoothStep(.009,.026,FMath::Min(t,1-t));
   V.Add(FVector(x,y,z)+Delta+FVector(sin(a),0,cos(a))*(.002*(1-band)));
   UV.Emplace(double(i)/W,t);
   Paint.Add(t<.14 || t>.958 ? FLinearColor(.017f,.03f,.052f) :
    t<.16 || (t>.93 && t<.948) ? FLinearColor(.09f,.61f,.55f) :
    fabs(a)<.78 ? FLinearColor(.024f,.22f,.27f) : FLinearColor(.016f,.07f,.12f));
   if(First && j<H)
   {
    int K=j*W+i,B=j*W+(i+1)%W;
    Tri.Append({K,B,K+W,B,B+W,K+W});
   }
  }
  if(!Cloth) Cloth=MakeUnique<FJersey>();
  Cloth->Simulate(V,Dt,D[116],D[114],D[115]);
  const FQuat Q(FVector::UpVector,Angle+.16);
  for(auto& P:V) P=Q.RotateVector(FVector(-P.Z,P.X,P.Y)*100);
  for(int j=0;j<=H;j++) for(int i=0;i<W;i++)
  {
   auto U=V[j*W+(i+1)%W]-V[j*W+(i+W-1)%W];
   auto T=V[FMath::Min(H,j+1)*W+i]-V[FMath::Max(0,j-1)*W+i];
   N.Add((T^U).GetSafeNormal());
  }
  if(First) Mesh->CreateMeshSection_LinearColor(0,V,Tri,N,UV,Paint,{},false,false);
  else Mesh->UpdateMeshSection_LinearColor(0,V,N,UV,Paint,{},false);
 }
};
