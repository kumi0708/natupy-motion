#pragma once
#include "Components/PoseableMeshComponent.h"
#include "Engine/SkeletalMesh.h"

// The reference pose is immutable. Each frame starts from its original local
// rotations, so playback loops and long sessions do not accumulate offsets.
struct FRunnerExpression
{
 struct FDriver
 {
  FName Name;
  FTransform Rest;
  FVector Blink,Smile,Focus,Breath;
 };
 TArray<FDriver> Drivers;
 double Clock=0, NextBlink=1.55, Smile=0, Focus=0;
 FRandomStream Rhythm{7102};
 bool LoggedBlink=false;

 void Bind(UPoseableMeshComponent* Mesh)
 {
  auto* Asset=Mesh->GetSkinnedAsset();
  if(!Asset) return;
  const auto& Ref=Asset->GetRefSkeleton();
  TArray<FTransform> Rest=Ref.GetRefBonePose();
  for(int i=0;i<Rest.Num();++i)
  {
   int Parent=Ref.GetParentIndex(i);
   if(Parent!=INDEX_NONE) Rest[i]*=Rest[Parent];
   FString Name=Ref.GetBoneName(i).ToString();
   if(!Name.StartsWith(TEXT("FACIAL_")) || Name.Contains(TEXT("12IPV"))) continue;
   const FVector P=Rest[i].GetLocation();
   double Side=P.X<0?-1.:1.;
   FVector Blink(0),Joy(0),Effort(0),Air(0);
   if(Name.Contains(TEXT("Eyelid")) || Name.Contains(TEXT("EyelashesUpper")))
   {
    bool Upper=Name.Contains(TEXT("Upper"));
    double Taper=FMath::Clamp(1.-FMath::Square((fabs(P.X)-3.15)/1.85),.26,1.);
    double Row=Name.Contains(TEXT("Furrow"))?.19:Name.Contains(TEXT("UpperB"))?.65:Name.Contains(TEXT("LowerB"))?.55:1.;
    Blink=FVector(0,.18,Upper?-.84:.29)*Taper*Row;
    Effort=Blink*.16;
    if(!Upper) Joy=Blink*.46;
    UE_LOG(LogTemp,Verbose,TEXT("%s ref %s"),*Name,*P.ToString());
   }
   else if(Name.Contains(TEXT("Forehead")))
   {
    Effort=FVector(-Side*.08,0,Name.Contains(TEXT("In"))?-.18:-.055);
    Joy.Z=.09;
    Air.Z=.022;
   }
   else if(Name.Contains(TEXT("LipCorner")))
   {
    Joy=FVector(.36*Side,-.17,.48);
    Effort=FVector(.09*Side,0,-.045);
   }
   else if(Name.Contains(TEXT("LipUpper")) || Name.Contains(TEXT("LipLower")))
   {
    double T=FMath::Clamp(fabs(P.X)/2.6,0.,1.);
    Joy=FVector(.24*Side*T,-.10*T,.33*T*T+.045);
    Effort.Z=Name.Contains(TEXT("Lower"))?-.048:.025;
    if(Name.Contains(TEXT("Lower"))) Air.Z=-.055;
   }
   else if(Name.Contains(TEXT("Cheek")))
   {
    Joy=FVector(Side*.09,.055,.21);
    Effort.Z=.055;
   }
   else if(Name==TEXT("FACIAL_C_Jaw")) Air.Z=-.05;
   else continue;
   Drivers.Add({Ref.GetBoneName(i),Rest[i],Blink,Joy,Effort,Air});
  }
  UE_LOG(LogTemp,Display,TEXT("MetaHuman: bound %d expression joints"),Drivers.Num());
 }

 void Update(UPoseableMeshComponent* Mesh,double Dt,int Mode,int Motion,double Impulse,bool CloseEyes)
 {
  if(Drivers.IsEmpty()) Bind(Mesh);
  Clock+=Dt;
  if(Clock>NextBlink+.245) NextBlink=Clock+Rhythm.FRandRange(2.35f,5.4f);
  const double Age=Clock-NextBlink;
  const double Blink=CloseEyes?1.:FMath::SmoothStep(0.,.069,Age)*(1.-FMath::SmoothStep(.096,.232,Age));
  if(!LoggedBlink && Blink>.72)
  {
   UE_LOG(LogTemp,Display,TEXT("MetaHuman eyelids: closure %.2f"),Blink);
   LoggedBlink=true;
  }
  const double Breathing=.5+.5*sin(Clock*(Motion==0?3.95:2.45));
  const double Joy=Mode==1?1.:Mode==0?(Motion==1?.39:.14)*(.74+.26*sin(Clock*1.23)):0.;
  const double Effort=Mode==2?1.:Mode==0?FMath::Clamp((Motion==0?.43:.08)+Impulse*.55,0.,1.):0.;
  const double Blend=1-exp(-Dt*8.);
  Smile+=Blend*(Joy-Smile);
  Focus+=Blend*(Effort-Focus);
  for(const FDriver& Driver:Drivers)
  {
   FTransform Pose=Driver.Rest;
   Pose.AddToTranslation(Driver.Blink*Blink+Driver.Smile*Smile+Driver.Focus*Focus*(1-Blink)+Driver.Breath*Breathing);
   Mesh->SetBoneTransformByName(Driver.Name,Pose,EBoneSpaces::ComponentSpace);
  }
 }
};
