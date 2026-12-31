#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "Lab.generated.h"

UCLASS()
class ALabMode : public AGameModeBase
{
 GENERATED_BODY()
public:
 ALabMode();
};

UCLASS()
class ALabHUD : public AHUD
{
 GENERATED_BODY()
public:
 virtual void DrawHUD() override;
 UFUNCTION(BlueprintPure,Category="NatuPy")
 TArray<FVector> DisplacementsCM(bool Right) const;
private:
 void Calculate();
 TSharedPtr<struct FChestView> Chest;
 bool Graph=false;
 double Angle=.12,Zoom=1.;
 int32 Point=14;
 bool LoadClip(const FString& Path);
 void Controls();
 int32 SizeIndex=3, Support=1, Motion=0, Frame=0;
 double Soft=1, Damp=1, TimeSec=0;
 bool Confirmed=false, Paused=false, Slow=false;

 UPROPERTY(Transient)
 FString Status;
 TFuture<FString> Job;
 UPROPERTY(Transient)
 TArray<double> Data;
};
