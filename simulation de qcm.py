import pandas as pd
import random


"""
------------------
Auteur : Léo Goffin

Un grand merci à Mathilde Cognet, Armelle Piret, Léo Brusten et Noreen Chau pour leur aide précieuse
sans qui le quiz n'aurait pas vraiment de valeur.

------------------

Le quiz et le tableau excel "grandqcm.xlsx" ou "petitqcm.xlsx" doivent être dans le même dossier. Si le problème 
persiste veuillez utiliser VScode ou Spider et télécharger la bibliothèque pandas (et random) avec :

pip install pandas
pip install random

Les tableaux ne doivent pas être ouvert avant le démarrage du quiz.

------------------
"""


random.seed()
def load_questions(excel_file):
    try:
        return pd.read_excel(excel_file)
    except FileNotFoundError:
        print(f"Fichier {excel_file} introuvable.")
        return None

def ask_question(row, number):
    print(f"\n {number+1}. {row['question']}  (Question N°{row['Number']})\n")
    
    choices = [
        (row['choice1'], 1),
        (row['choice2'], 2),
        (row['choice3'], 3),
        (row['choice4'], 4),
    ]
    
    random.shuffle(choices)

    for i, (text, _) in enumerate(choices, 1):
        print(f"{i}. {text}")
    print("\n")
    for new_index, (_, original_index) in enumerate(choices, 1):
        if original_index == row['answer']:
            correct_answer = new_index
            break

    while True:
        user_input = input("Votre réponse : ")

        if user_input == "sup":    
            return user_input , correct_answer  
        
        elif 0 <= int(user_input) <= 4 :                 
            return int(user_input) , correct_answer    
        
        else :
            print("Entrée invalide")

def delete_question(excel_file,row):
    df = load_questions(excel_file)
    number = row['Number']
    if df is None:
        return
    
    if number not in df['Number'].values:
        print("Numéro non trouvé.")
        return
    
    else : 
        print(f"Es tu sur de vouloir supprimer la question (oui/non)?")
        print(f"\n {row['question']}  (Question N°{row['Number']})\n")
        if input("Choix :") == "oui" :
            df = df[df['Number'] != number]
            df.to_excel(excel_file, index=False)

            print(f"Question N°{number} supprimée avec succès.\n")
        else : print(f"Question conservée.\n")


def run_quiz(excel_file):
    df = load_questions(excel_file)
    if df is None:
        return
    total_questions = len(df)
    
    print(f"Il y a {total_questions} questions disponibles.")
    
    while True:
        try:
            n = int(input(f"Combien de questions veux tu dans cette session ? \n"))
            if 1 <= n <= total_questions:
                break
            else:
                print("Nombre invalide.")
        except ValueError:
            print("Veuillez entrer un nombre.")

    print(f"Génération d'un quiz authentique...\n")
    print(f"\n")
    df_shuffled = df.sample(frac=1).reset_index(drop=True)
    df_quiz = df_shuffled.head(n)

    abs = 0
    score = 0
    juste = 0
    for i, (_, row) in enumerate(df_quiz.iterrows()):
        a, b = ask_question(row, i)
        if a == "sup":
            delete_question(excel_file,row)
            n -= 1

        elif a == 0 :
            print(f"Abstention...  Réponse : {b}")
            abs +=1
        elif a == b :
            print("✅ Bonne réponse !")
            score += 1
            juste += 1
        else:
            print(f"❌ Mauvaise réponse. Réponse : {b}")
            score -= 0.33

    score20 = score * (20/n)
    print(f"\n🎯 Score final \n")
    print(f"Erreurs : {n-abs-juste}\n")

    print(f"Résultats : {score:.2f}/{n} = {score20:.2f}/20\n")


    if score20 < 10:
        print("Désolé c'est raté !\n")
    elif score20 <= 13.5:
        print("On est dans le bon là, bien joué\n")
    elif score20 < 17:
        print("Félicitation beau gosse\n")
    elif score20 < 19.99:
        print("Excellent !\n")
    else:
        print("Parfait !! \n")





if __name__ == "__main__":
    print(f"\n")
    print(f"---- Quiz de Matières premières et conception durable ----")
    print(f"Utiliser les nombres de 1 à 4 pour répondre\n")
    print(f"Ecrire sup pour supprimer définitevement une question inutile\n")

    print(f"Il existe deux qcm. Lequel veux tu ?")
    print(f"1. Grand (500+ questions)")
    print(f"2. Petit (57 questions)")
    choix = int(input("Choix :"))
    if choix == 1 : 
        run_quiz("grandqcm.xlsx")
    if choix == 2 : 
        run_quiz("petitqcm.xlsx")
    else : 
        print("Il faut écrire 1 ou 2 ")
    